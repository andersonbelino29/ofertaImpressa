import { describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import {
	createKiosksTestbed,
	InMemoryUnitOfWork,
	printableOffers,
	sequence,
	stationSecret,
} from "../../testing";
import {
	DEVICE_LINKED_ELSEWHERE,
	KIOSK_ALREADY_LINKED,
	KIOSK_NOT_IN_SIMULATION_STORE,
	PAIRING_INVALID,
	PAIRING_REQUIRES_ACTIVE,
	PAIRING_USED,
	SIMULATION_STORE_UNAVAILABLE,
	STATION_INACTIVE,
	STATION_UNAUTHORIZED,
} from "./station.service";

const CODE = "0123456789ABCDEF0123456789ABCDEF";
const CODE_2 = "FEDCBA9876543210FEDCBA9876543210";

async function paired(
	options: { uow?: InMemoryUnitOfWork; codes?: string[] } = {},
) {
	const t = createKiosksTestbed({
		uow: options.uow,
		generatePairingCode: sequence(...(options.codes ?? [CODE, CODE_2])),
	});
	const kiosk = await t.activeKiosk();
	const device = { installationId: randomUUIDv7(), secret: stationSecret("a") };
	return { t, kiosk, device };
}

async function activated() {
	const ctx = await paired();
	await ctx.t.module.stations.createPairingCode(
		ctx.t.organizationId,
		ctx.kiosk.id,
	);
	await ctx.t.module.stations.activate({ code: CODE, ...ctx.device });
	return ctx;
}

describe("StationService.createPairingCode", () => {
	it("returns the code valid for 10 minutes and stores only its hash", async () => {
		const { t, kiosk } = await paired();
		const result = await t.module.stations.createPairingCode(
			t.organizationId,
			kiosk.id,
		);
		expect(result).toEqual({
			code: CODE,
			expiresAt: new Date(t.clock.now().getTime() + 10 * 60 * 1000),
		});
		const stored = [
			...(t.uow as InMemoryUnitOfWork).state.pairingCodes.values(),
		];
		expect(stored).toHaveLength(1);
		expect(stored[0]?.codeHash).toMatch(/^[0-9a-f]{64}$/);
		expect(JSON.stringify(stored)).not.toContain(CODE);
	});

	it("regenerating replaces the previous code", async () => {
		const { t, kiosk, device } = await paired();
		await t.module.stations.createPairingCode(t.organizationId, kiosk.id);
		await t.module.stations.createPairingCode(t.organizationId, kiosk.id);
		await expect(
			t.module.stations.activate({ code: CODE, ...device }),
		).rejects.toMatchObject({ code: "invalid_input" });
		await expect(
			t.module.stations.activate({ code: CODE_2, ...device }),
		).resolves.toMatchObject({ kioskId: kiosk.id });
	});

	it("only for an active kiosk of an active store with account access", async () => {
		const t = createKiosksTestbed();
		const pending = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Novo",
		});
		await expect(
			t.module.stations.createPairingCode(t.organizationId, pending.id),
		).rejects.toMatchObject({
			code: "conflict",
			message: PAIRING_REQUIRES_ACTIVE,
		});

		const kiosk = await t.activeKiosk();
		t.access.block(t.organizationId);
		await expect(
			t.module.stations.createPairingCode(t.organizationId, kiosk.id),
		).rejects.toMatchObject({ message: PAIRING_REQUIRES_ACTIVE });
		t.access.allow(t.organizationId);
		t.stores.set(t.organizationId, { ...t.store, status: "inactive" });
		await expect(
			t.module.stations.createPairingCode(t.organizationId, kiosk.id),
		).rejects.toMatchObject({ message: PAIRING_REQUIRES_ACTIVE });
	});

	it("404 for an unknown kiosk", async () => {
		const t = createKiosksTestbed();
		await expect(
			t.module.stations.createPairingCode(t.organizationId, randomUUIDv7()),
		).rejects.toMatchObject({ code: "not_found" });
	});

	it("uses the random generator by default", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		const { code } = await t.module.stations.createPairingCode(
			t.organizationId,
			kiosk.id,
		);
		expect(code).toMatch(/^[0-9A-F]{32}$/);
	});
});

describe("StationService.activate", () => {
	it("links the device and returns kiosk and store names", async () => {
		const { t, kiosk, device } = await paired();
		await t.module.stations.createPairingCode(t.organizationId, kiosk.id);
		const result = await t.module.stations.activate({
			code: "0123-4567-89ab-cdef 0123456789abcdef",
			...device,
		});
		expect(result).toEqual({
			kioskId: kiosk.id,
			kioskName: "Totem Entrada",
			storeName: t.store.name,
		});
		const installation = await t.module.stations.installation(
			t.organizationId,
			kiosk.id,
		);
		expect(installation).toEqual({
			activatedAt: t.clock.now(),
			lastSeenAt: null,
			appVersion: null,
		});
		expect(t.events.events.at(-1)).toEqual({
			type: "kiosk.installation_activated",
			organizationId: t.organizationId,
			payload: { kioskId: kiosk.id, installationId: device.installationId },
		});
	});

	it("is idempotent for the same device", async () => {
		const { t, kiosk, device } = await activated();
		await expect(
			t.module.stations.activate({ code: CODE, ...device }),
		).resolves.toMatchObject({ kioskId: kiosk.id });
	});

	it("refuses another device while linked", async () => {
		const { t } = await activated();
		await expect(
			t.module.stations.activate({
				code: CODE,
				installationId: randomUUIDv7(),
				secret: stationSecret("b"),
			}),
		).rejects.toMatchObject({
			code: "conflict",
			message: KIOSK_ALREADY_LINKED,
		});
	});

	it("refuses a used code after the device was released", async () => {
		const { t, kiosk } = await activated();
		const installations = (t.uow as InMemoryUnitOfWork).state.installations;
		installations.delete(kiosk.id);
		await expect(
			t.module.stations.activate({
				code: CODE,
				installationId: randomUUIDv7(),
				secret: stationSecret("c"),
			}),
		).rejects.toMatchObject({ code: "conflict", message: PAIRING_USED });
	});

	it("refuses an expired or unknown code on the code field", async () => {
		const { t, kiosk, device } = await paired();
		await t.module.stations.createPairingCode(t.organizationId, kiosk.id);
		t.clock.advance(10 * 60 * 1000);
		await expect(
			t.module.stations.activate({ code: CODE, ...device }),
		).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "code", message: PAIRING_INVALID }],
		});
		await expect(
			t.module.stations.activate({ code: "FFFF", ...device }),
		).rejects.toMatchObject({ code: "invalid_input" });
	});

	it("refuses an inactive kiosk, store or account", async () => {
		const { t, kiosk, device } = await paired();
		await t.module.stations.createPairingCode(t.organizationId, kiosk.id);
		await t.module.kiosks.changeStatus(t.organizationId, kiosk.id, {
			status: "inactive",
		});
		await expect(
			t.module.stations.activate({ code: CODE, ...device }),
		).rejects.toMatchObject({ code: "conflict", message: STATION_INACTIVE });
		await t.module.kiosks.changeStatus(t.organizationId, kiosk.id, {
			status: "active",
		});
		t.access.block(t.organizationId);
		await expect(
			t.module.stations.activate({ code: CODE, ...device }),
		).rejects.toMatchObject({ message: STATION_INACTIVE });
		t.access.allow(t.organizationId);
		t.stores.set(t.organizationId, { ...t.store, status: "inactive" });
		await expect(
			t.module.stations.activate({ code: CODE, ...device }),
		).rejects.toMatchObject({ message: STATION_INACTIVE });
	});

	it("refuses when the kiosk is gone", async () => {
		const { t, kiosk, device } = await paired();
		await t.module.stations.createPairingCode(t.organizationId, kiosk.id);
		(t.uow as InMemoryUnitOfWork).state.kiosks.delete(kiosk.id);
		await expect(
			t.module.stations.activate({ code: CODE, ...device }),
		).rejects.toMatchObject({ message: STATION_INACTIVE });
	});

	it("refuses a device already linked to another kiosk", async () => {
		const { t, device } = await activated();
		const other = await t.activeKiosk({ name: "Totem 2" });
		await t.module.stations.createPairingCode(t.organizationId, other.id);
		await expect(
			t.module.stations.activate({ code: CODE_2, ...device }),
		).rejects.toMatchObject({
			code: "conflict",
			message: DEVICE_LINKED_ELSEWHERE,
		});
	});

	it("validates the device identity", async () => {
		const t = createKiosksTestbed();
		await expect(
			t.module.stations.activate({
				code: CODE,
				installationId: "x",
				secret: "y",
			}),
		).rejects.toMatchObject({ code: "invalid_input" });
	});

	it("leaves no installation when the write fails", async () => {
		const uow = new InMemoryUnitOfWork();
		const { t, kiosk, device } = await paired({ uow });
		await t.module.stations.createPairingCode(t.organizationId, kiosk.id);
		uow.failNext("pairingCodes.markUsed");
		await expect(
			t.module.stations.activate({ code: CODE, ...device }),
		).rejects.toThrow("injected failure");
		expect(uow.state.installations.size).toBe(0);
		expect(t.events.types()).not.toContain("kiosk.installation_activated");
	});
});

describe("StationService.release", () => {
	it("deletes the installation and the pairing code", async () => {
		const { t, kiosk, device } = await activated();
		await t.module.stations.release(t.organizationId, kiosk.id);
		expect(
			await t.module.stations.installation(t.organizationId, kiosk.id),
		).toBeNull();
		expect((t.uow as InMemoryUnitOfWork).state.pairingCodes.size).toBe(0);
		expect(t.events.types().at(-1)).toBe("kiosk.installation_released");
		await expect(
			t.module.stations.authenticate(device.installationId, device.secret),
		).rejects.toMatchObject({ status: 401 });
	});

	it("is quiet when nothing is linked", async () => {
		const { t, kiosk } = await paired();
		await t.module.stations.release(t.organizationId, kiosk.id);
		expect(t.events.types()).not.toContain("kiosk.installation_released");
	});

	it("404 for an unknown kiosk", async () => {
		const t = createKiosksTestbed();
		await expect(
			t.module.stations.release(t.organizationId, randomUUIDv7()),
		).rejects.toMatchObject({ code: "not_found" });
		await expect(
			t.module.stations.installation(t.organizationId, randomUUIDv7()),
		).rejects.toMatchObject({ code: "not_found" });
	});
});

describe("StationService.authenticate", () => {
	it("returns the station scope", async () => {
		const { t, kiosk, device } = await activated();
		const scope = await t.module.stations.authenticate(
			device.installationId,
			device.secret,
		);
		expect(scope).toMatchObject({
			organizationId: t.organizationId,
			origin: "station",
			store: { id: t.store.id },
			kiosk: { id: kiosk.id },
		});
	});

	it("401 for missing, malformed or wrong credentials", async () => {
		const { t, device } = await activated();
		const attempts: [string | null, string | null][] = [
			[null, device.secret],
			[device.installationId, null],
			["not-a-uuid", device.secret],
			[device.installationId, "short"],
			[device.installationId, stationSecret("b")],
			[randomUUIDv7(), device.secret],
		];
		for (const [id, secret] of attempts) {
			await expect(
				t.module.stations.authenticate(id, secret),
			).rejects.toMatchObject({
				code: "unauthenticated",
				status: 401,
				message: STATION_UNAUTHORIZED,
			});
		}
	});

	it("401 when the kiosk, the store or the account stops", async () => {
		const { t, kiosk, device } = await activated();
		const auth = () =>
			t.module.stations.authenticate(device.installationId, device.secret);
		await t.module.kiosks.changeStatus(t.organizationId, kiosk.id, {
			status: "inactive",
		});
		await expect(auth()).rejects.toMatchObject({ status: 401 });
		await t.module.kiosks.changeStatus(t.organizationId, kiosk.id, {
			status: "active",
		});
		t.stores.set(t.organizationId, { ...t.store, status: "inactive" });
		await expect(auth()).rejects.toMatchObject({ status: 401 });
		t.stores.set(t.organizationId, t.store);
		t.access.block(t.organizationId);
		await expect(auth()).rejects.toMatchObject({ status: 401 });
		t.access.allow(t.organizationId);
		await expect(auth()).resolves.toBeDefined();
	});
});

describe("StationService.snapshot and heartbeat", () => {
	it("returns kiosk, store, resolved layout and offers in the store's date", async () => {
		const { t, kiosk, device } = await activated();
		const scope = await t.module.stations.authenticate(
			device.installationId,
			device.secret,
		);
		const snapshot = await t.module.stations.snapshot(scope);
		expect(snapshot).toEqual({
			kiosk: {
				id: kiosk.id,
				name: kiosk.name,
				code: kiosk.code,
				paperWidth: 80,
				orientation: "vertical",
			},
			store: {
				id: t.store.id,
				name: t.store.name,
				logoUrl: null,
				primaryColor: "#078738",
				secondaryColor: "#0bb34b",
			},
			layout: expect.objectContaining({
				title: "OFERTAS DO DIA",
				source: "default",
			}),
			offers: {
				promotions: 1,
				items: 3,
				categories: [
					{ name: "Açougue", items: 1 },
					{ name: "Bebidas", items: 1 },
					{ name: "Hortifruti", items: 1 },
				],
				fingerprint: printableOffers().fingerprint,
			},
			serverTime: t.clock.now(),
		});
		expect(t.offers.calls.at(-1)).toEqual({
			organizationId: t.organizationId,
			storeId: t.store.id,
			date: "2025-08-01",
			paperWidth: 80,
		});
	});

	it("records the heartbeat on the installation and the kiosk", async () => {
		const { t, kiosk, device } = await activated();
		const scope = await t.module.stations.authenticate(
			device.installationId,
			device.secret,
		);
		t.clock.advance(30_000);
		await t.module.stations.heartbeat(scope, "2.2.0");
		expect(
			await t.module.stations.installation(t.organizationId, kiosk.id),
		).toMatchObject({ lastSeenAt: t.clock.now(), appVersion: "2.2.0" });
		expect(
			(await t.module.kiosks.get(t.organizationId, kiosk.id)).lastSeenAt,
		).toEqual(t.clock.now());
	});

	it("never beats for a simulation", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		const scope = await t.module.stations.simulationScope(
			t.organizationId,
			t.store.id,
			kiosk.id,
		);
		await t.module.stations.heartbeat(scope, "web");
		expect(
			(await t.module.kiosks.get(t.organizationId, kiosk.id)).lastSeenAt,
		).toBeNull();
	});
});

describe("StationService.simulationScope", () => {
	it("simulates a store without a device", async () => {
		const t = createKiosksTestbed();
		const scope = await t.module.stations.simulationScope(
			t.organizationId,
			t.store.id,
		);
		expect(scope).toMatchObject({ kiosk: null, origin: "simulation" });
		const snapshot = await t.module.stations.snapshot(scope);
		expect(snapshot.kiosk).toBeNull();
		expect(t.offers.calls.at(-1)?.paperWidth).toBe(80);
	});

	it("uses the chosen kiosk of the store", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk({ paperWidth: 58 });
		const scope = await t.module.stations.simulationScope(
			t.organizationId,
			t.store.id,
			kiosk.id,
		);
		await t.module.stations.snapshot(scope);
		expect(t.offers.calls.at(-1)?.paperWidth).toBe(58);
	});

	it("refuses an inactive store and a kiosk of another store", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		const inactive = t.stores.add(t.organizationId, { status: "inactive" });
		await expect(
			t.module.stations.simulationScope(t.organizationId, inactive.id),
		).rejects.toMatchObject({
			code: "not_found",
			message: SIMULATION_STORE_UNAVAILABLE,
		});
		const other = t.stores.add(t.organizationId);
		await expect(
			t.module.stations.simulationScope(t.organizationId, other.id, kiosk.id),
		).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "kioskId", message: KIOSK_NOT_IN_SIMULATION_STORE }],
		});
	});
});
