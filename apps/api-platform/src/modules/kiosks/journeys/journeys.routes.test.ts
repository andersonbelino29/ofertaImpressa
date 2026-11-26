import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Problem } from "@offer-hub/http";
import { printableOffers } from "@offer-hub/kiosks/testing";
import { randomUUIDv7 } from "bun";
import { createKiosksFixture } from "../testing/kiosks-fixture";

const f = await createKiosksFixture("journeys-routes");
afterAll(() => f.db.close());

const owner = f.owner.bearer;
let member: Record<string, string>;
let kioskId: string;
let station: Record<string, string>;

type Recorded = {
	journeyId: string;
	choice: string;
	newContact: boolean;
	receipt: { html: string; paperWidth: number };
};

beforeAll(async () => {
	member = (await f.joinAs("member@journeys.com", "member")).bearer;
	const created = await f.send("POST", "/v1/kiosks", owner, {
		storeId: f.store.id,
		name: "Totem",
		paperWidth: 58,
	});
	kioskId = (await f.json<{ id: string }>(created)).id;
	await (
		await f.send("POST", `/v1/kiosks/${kioskId}/activate`, owner, {
			plan: "monthly",
			paymentMethod: "pix",
		})
	).json();
	const pairing = await f.send(
		"POST",
		`/v1/kiosks/${kioskId}/pairing-code`,
		owner,
	);
	const { code } = await f.json<{ code: string }>(pairing);
	const device = { installationId: randomUUIDv7(), secret: "e".repeat(64) };
	await (
		await f.send("POST", "/v1/station/activate", {}, { code, ...device })
	).json();
	station = f.stationHeaders(device.installationId, device.secret);
});

const record = async (body: Record<string, unknown>, headers = station) => {
	const res = await f.send("POST", "/v1/station/journeys", headers, body);
	return { res, body: (await res.json()) as { data: Recorded } & Problem };
};

const customer = {
	name: "Maria Souza",
	whatsapp: "48999991234",
	consent: true,
};

describe("POST /v1/station/journeys", () => {
	it("401 without the station credential (even with a user session)", async () => {
		expect(
			(await record({ id: randomUUIDv7(), choice: "no" }, owner)).res.status,
		).toBe(401);
	});

	it("records 'yes' with a new contact and returns the receipt", async () => {
		const id = randomUUIDv7();
		const { res, body } = await record({
			id,
			choice: "yes",
			fingerprint: f.offers.offers.fingerprint,
			...customer,
		});
		expect(res.status).toBe(200);
		expect(body.data).toEqual({
			journeyId: id,
			choice: "yes",
			newContact: true,
			receipt: { html: f.offers.offers.receiptHtml, paperWidth: 58 },
		});
		expect(f.contacts.contacts.at(-1)).toMatchObject({
			source: "kiosk",
			storeId: f.store.id,
		});

		const retry = await record({ id, choice: "no" });
		expect(retry.body.data).toMatchObject({ choice: "yes", newContact: true });
		const again = await record({
			id: randomUUIDv7(),
			choice: "yes",
			...customer,
		});
		expect(again.body.data).toMatchObject({
			choice: "registered",
			newContact: false,
		});
	});

	it("400 for an incomplete 'yes' and an invalid answer", async () => {
		const incomplete = await record({
			id: randomUUIDv7(),
			choice: "yes",
			name: "Ana",
		});
		expect(incomplete.res.status).toBe(400);
		expect(incomplete.body.fix).toBe("Confira nome, WhatsApp e consentimento.");
		const invalid = await record({ id: randomUUIDv7(), choice: "SIM" });
		expect(invalid.res.status).toBe(400);
	});

	it("409 offers_changed and 409 without offers", async () => {
		const changed = await record({
			id: randomUUIDv7(),
			choice: "no",
			fingerprint: "old",
		});
		expect(changed.res.status).toBe(409);
		expect(changed.body).toMatchObject({
			code: "offers_changed",
			title:
				"As ofertas foram atualizadas. Toque novamente para imprimir as ofertas atuais.",
		});
		const current = f.offers.offers;
		f.offers.offers = printableOffers([]);
		const empty = await record({ id: randomUUIDv7(), choice: "no" });
		f.offers.offers = current;
		expect(empty.res.status).toBe(409);
		expect(empty.body.title).toBe(
			"A loja não possui ofertas vigentes para imprimir.",
		);
	});

	it("reports the print status and never downgrades submitted", async () => {
		const id = randomUUIDv7();
		await record({ id, choice: "registered" });
		const report = async (status: string) => {
			const res = await f.send(
				"POST",
				`/v1/station/journeys/${id}/print-status`,
				station,
				{
					status,
				},
			);
			return {
				res,
				body: (await res.json()) as {
					data: { journeyId: string; printStatus: string };
				} & Problem,
			};
		};
		expect((await report("submitted")).body.data).toEqual({
			journeyId: id,
			printStatus: "submitted",
		});
		expect((await report("failed")).body.data.printStatus).toBe("submitted");
		expect((await report("printed")).res.status).toBe(400);
		const unknown = await f.send(
			"POST",
			`/v1/station/journeys/${randomUUIDv7()}/print-status`,
			station,
			{ status: "failed" },
		);
		expect(unknown.status).toBe(404);
		await unknown.json();
	});
});

describe("simulation", () => {
	it("401 without a session; a member (kiosk:read) gets the snapshot", async () => {
		const anonymous = await f.call(
			`/v1/kiosks/simulation/snapshot?storeId=${f.store.id}`,
		);
		expect(anonymous.status).toBe(401);
		await anonymous.json();
		const res = await f.call(
			`/v1/kiosks/simulation/snapshot?storeId=${f.store.id}`,
			{
				headers: member,
			},
		);
		expect(res.status).toBe(200);
		expect(await f.json<unknown>(res)).toMatchObject({
			kiosk: null,
			store: { id: f.store.id },
		});
		const withKiosk = await f.call(
			`/v1/kiosks/simulation/snapshot?storeId=${f.store.id}&kioskId=${kioskId}`,
			{ headers: member },
		);
		expect(await f.json<unknown>(withKiosk)).toMatchObject({
			kiosk: { id: kioskId, paperWidth: 58 },
		});
	});

	it("400 for a kiosk of another store, 404 for an inactive store", async () => {
		const other = f.stores.add(f.owner.organizationId);
		const res = await f.call(
			`/v1/kiosks/simulation/snapshot?storeId=${other.id}&kioskId=${kioskId}`,
			{ headers: owner },
		);
		expect(res.status).toBe(400);
		expect(((await res.json()) as Problem).errors?.[0]?.message).toBe(
			"Totem não pertence à loja da simulação.",
		);
		const inactive = f.stores.add(f.owner.organizationId, {
			status: "inactive",
		});
		const gone = await f.call(
			`/v1/kiosks/simulation/snapshot?storeId=${inactive.id}`,
			{
				headers: owner,
			},
		);
		expect(gone.status).toBe(404);
		await gone.json();
	});

	it("records journeys with origin simulation and contacts with source simulation", async () => {
		const id = randomUUIDv7();
		const res = await f.send("POST", "/v1/kiosks/simulation/journeys", member, {
			id,
			choice: "yes",
			storeId: f.store.id,
			kioskId,
			name: "João Lima",
			whatsapp: "48988887777",
			consent: true,
		});
		expect(res.status).toBe(200);
		expect(await f.json<unknown>(res)).toMatchObject({
			journeyId: id,
			choice: "yes",
			newContact: true,
		});
		expect(f.contacts.contacts.at(-1)?.source).toBe("simulation");

		const status = await f.send(
			"POST",
			`/v1/kiosks/simulation/journeys/${id}/print-status`,
			member,
			{ status: "unknown", storeId: f.store.id, kioskId },
		);
		expect(await f.json<unknown>(status)).toEqual({
			journeyId: id,
			printStatus: "unknown",
		});
		const wrongScope = await f.send(
			"POST",
			`/v1/kiosks/simulation/journeys/${id}/print-status`,
			member,
			{ status: "submitted", storeId: f.store.id },
		);
		expect(wrongScope.status).toBe(404);
		await wrongScope.json();
	});
});
