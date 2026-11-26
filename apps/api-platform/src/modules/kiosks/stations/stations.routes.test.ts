import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Problem } from "@offer-hub/http";
import { randomUUIDv7 } from "bun";
import { createKiosksFixture } from "../testing/kiosks-fixture";

const f = await createKiosksFixture("stations-routes");
afterAll(() => f.db.close());

const owner = f.owner.bearer;
let member: Record<string, string>;

const secret = (c: string) => c.repeat(64);

async function kiosk(activate = true) {
	const res = await f.send("POST", "/v1/kiosks", owner, {
		storeId: f.store.id,
		name: "Totem",
	});
	const { id } = await f.json<{ id: string }>(res);
	if (activate) {
		const done = await f.send("POST", `/v1/kiosks/${id}/activate`, owner, {
			plan: "annual",
			paymentMethod: "debit_card",
		});
		await done.json();
	}
	return id;
}

async function pairingCode(
	id: string,
	headers: Record<string, string> = owner,
) {
	const res = await f.send("POST", `/v1/kiosks/${id}/pairing-code`, headers);
	return {
		res,
		body: (await res.json()) as {
			data: { code: string; expiresAt: string };
		} & Problem,
	};
}

const activateDevice = async (body: Record<string, unknown>) => {
	const res = await f.send("POST", "/v1/station/activate", {}, body);
	return {
		res,
		body: (await res.json()) as { data: Record<string, unknown> } & Problem,
	};
};

beforeAll(async () => {
	member = (await f.joinAs("member@stations.com", "member")).bearer;
});

describe("POST /v1/kiosks/:id/pairing-code", () => {
	it("409 for a kiosk waiting for activation; 403 for a member", async () => {
		const id = await kiosk(false);
		const { res, body } = await pairingCode(id);
		expect(res.status).toBe(409);
		expect(body.title).toBe("Habilite o Totem e confira seu acesso à loja.");
		expect((await pairingCode(id, member)).res.status).toBe(403);
		expect((await pairingCode(randomUUIDv7())).res.status).toBe(404);
	});

	it("returns a 32-hex code valid for 10 minutes", async () => {
		const id = await kiosk();
		const { res, body } = await pairingCode(id);
		expect(res.status).toBe(200);
		expect(body.data.code).toMatch(/^[0-9A-F]{32}$/);
		const ttl = Date.parse(body.data.expiresAt) - Date.now();
		expect(ttl).toBeGreaterThan(9 * 60 * 1000);
		expect(ttl).toBeLessThanOrEqual(10 * 60 * 1000);
	});
});

describe("device activation and station snapshot", () => {
	it("activates, is idempotent, refuses another device and serves the snapshot", async () => {
		const id = await kiosk();
		const none = await f.call(`/v1/kiosks/${id}/installation`, {
			headers: member,
		});
		expect(await f.json<unknown>(none)).toBeNull();

		const { body: pairing } = await pairingCode(id);
		const device = { installationId: randomUUIDv7(), secret: secret("a") };
		const first = await activateDevice({
			code: pairing.data.code.toLowerCase(),
			...device,
		});
		expect(first.res.status).toBe(200);
		expect(first.body.data).toEqual({
			kioskId: id,
			kioskName: "Totem",
			storeName: f.store.name,
		});
		expect(
			(await activateDevice({ code: pairing.data.code, ...device })).res.status,
		).toBe(200);
		const other = await activateDevice({
			code: pairing.data.code,
			installationId: randomUUIDv7(),
			secret: secret("b"),
		});
		expect(other.res.status).toBe(409);
		expect(other.body.title).toBe(
			"Totem já vinculado. Libere o equipamento pelo administrativo.",
		);

		const headers = f.stationHeaders(device.installationId, device.secret);
		const snapshot = await f.call("/v1/station/snapshot?version=2.2.0", {
			headers,
		});
		expect(snapshot.status).toBe(200);
		const data = await f.json<Record<string, unknown>>(snapshot);
		expect(data).toMatchObject({
			kiosk: { id, name: "Totem", paperWidth: 80, orientation: "vertical" },
			store: { id: f.store.id, name: f.store.name },
			layout: { title: "OFERTAS DO DIA", source: "default" },
			offers: {
				promotions: 1,
				items: 3,
				fingerprint: f.offers.offers.fingerprint,
			},
		});

		const installation = await f.call(`/v1/kiosks/${id}/installation`, {
			headers: owner,
		});
		expect(await f.json<unknown>(installation)).toMatchObject({
			appVersion: "2.2.0",
		});
		const kioskRes = await f.call(`/v1/kiosks/${id}`, { headers: owner });
		expect(
			(await f.json<{ lastSeenAt: string | null }>(kioskRes)).lastSeenAt,
		).not.toBeNull();

		const released = await f.send(
			"DELETE",
			`/v1/kiosks/${id}/installation`,
			member,
		);
		expect(released.status).toBe(403);
		await released.json();
		const release = await f.send(
			"DELETE",
			`/v1/kiosks/${id}/installation`,
			owner,
		);
		expect(release.status).toBe(204);
		await release.text();
		const refused = await f.call("/v1/station/snapshot", { headers });
		expect(refused.status).toBe(401);
		expect(((await refused.json()) as Problem).title).toBe(
			"Estação não autorizada. Confira o vínculo no administrativo.",
		);
	});

	it("400 for an invalid or expired code and a malformed device identity", async () => {
		const invalid = await activateDevice({
			code: "0".repeat(32),
			installationId: randomUUIDv7(),
			secret: secret("c"),
		});
		expect(invalid.res.status).toBe(400);
		expect(invalid.body.errors?.[0]?.message).toBe(
			"Código de instalação inválido ou expirado. Gere outro no administrativo.",
		);
		const malformed = await activateDevice({
			code: "X",
			installationId: "x",
			secret: "y",
		});
		expect(malformed.res.status).toBe(400);
	});

	it("401 without the station headers or with an inactive kiosk", async () => {
		const anonymous = await f.call("/v1/station/snapshot");
		expect(anonymous.status).toBe(401);
		await anonymous.json();

		const id = await kiosk();
		const { body: pairing } = await pairingCode(id);
		const device = { installationId: randomUUIDv7(), secret: secret("d") };
		await activateDevice({ code: pairing.data.code, ...device });
		const off = await f.send("POST", `/v1/kiosks/${id}/status`, owner, {
			status: "inactive",
		});
		await off.json();
		const res = await f.call("/v1/station/snapshot", {
			headers: f.stationHeaders(device.installationId, device.secret),
		});
		expect(res.status).toBe(401);
		await res.json();
	});
});
