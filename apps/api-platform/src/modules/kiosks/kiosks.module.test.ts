import { afterAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import { kiosksTags } from "./kiosks.module";
import { createKiosksFixture } from "./testing/kiosks-fixture";

const f = await createKiosksFixture("flow");
afterAll(() => f.db.close());

describe("kiosksModule (end-to-end flow)", () => {
	it("create → activate → pairing code → station activate → snapshot → journey yes → print status", async () => {
		const owner = f.owner.bearer;

		const created = await f.send("POST", "/v1/kiosks", owner, {
			storeId: f.store.id,
			name: "Totem Entrada",
		});
		expect(created.status).toBe(201);
		const kiosk = await f.json<{
			id: string;
			status: string;
			code: string | null;
		}>(created);
		expect(kiosk).toMatchObject({ status: "pending_activation", code: null });

		const activated = await f.send(
			"POST",
			`/v1/kiosks/${kiosk.id}/activate`,
			owner,
			{
				plan: "monthly",
				paymentMethod: "pix",
			},
		);
		const license = await f.json<{ status: string; code: string }>(activated);
		expect(license.status).toBe("active");
		expect(license.code).toMatch(/^[0-9A-F]{10}$/);

		const pairing = await f.send(
			"POST",
			`/v1/kiosks/${kiosk.id}/pairing-code`,
			owner,
		);
		const { code } = await f.json<{ code: string }>(pairing);

		const device = { installationId: randomUUIDv7(), secret: "9f".repeat(32) };
		const linked = await f.send(
			"POST",
			"/v1/station/activate",
			{},
			{ code, ...device },
		);
		expect(await f.json<unknown>(linked)).toEqual({
			kioskId: kiosk.id,
			kioskName: "Totem Entrada",
			storeName: f.store.name,
		});

		const headers = f.stationHeaders(device.installationId, device.secret);
		const snapshotRes = await f.call("/v1/station/snapshot?version=web", {
			headers,
		});
		const snapshot = await f.json<{
			kiosk: { code: string };
			offers: { items: number; fingerprint: string };
		}>(snapshotRes);
		expect(snapshot.kiosk.code).toBe(license.code);
		expect(snapshot.offers.items).toBe(3);

		const journeyId = randomUUIDv7();
		const journey = await f.send("POST", "/v1/station/journeys", headers, {
			id: journeyId,
			choice: "yes",
			name: "Cliente Teste",
			whatsapp: "(48) 99876-5432",
			consent: true,
			fingerprint: snapshot.offers.fingerprint,
		});
		const recorded = await f.json<{
			choice: string;
			newContact: boolean;
			receipt: { html: string };
		}>(journey);
		expect(recorded).toMatchObject({ choice: "yes", newContact: true });
		expect(recorded.receipt.html).toContain("OFERTAS DE HOJE");

		const printed = await f.send(
			"POST",
			`/v1/station/journeys/${journeyId}/print-status`,
			headers,
			{ status: "submitted" },
		);
		expect(await f.json<unknown>(printed)).toEqual({
			journeyId,
			printStatus: "submitted",
		});

		expect(f.events.types()).toEqual([
			"kiosk.created",
			"kiosk.activated",
			"kiosk.installation_activated",
			"journey.recorded",
			"journey.answered",
		]);
		expect(f.contacts.contacts).toHaveLength(1);
	});

	it("exports its OpenAPI tags", () => {
		expect(kiosksTags.map((t) => t.name)).toEqual([
			"Kiosks",
			"Kiosk layouts",
			"Stations",
			"Journeys",
		]);
	});
});
