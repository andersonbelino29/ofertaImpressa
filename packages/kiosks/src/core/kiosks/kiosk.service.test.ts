import { describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import { randomUUIDv7 } from "bun";
import {
	createKiosksTestbed,
	InMemoryUnitOfWork,
	sequence,
} from "../../testing";

const expectError = async (promise: Promise<unknown>, shape: object) => {
	const error = await promise.then(
		() => null,
		(e: unknown) => e,
	);
	expect(error).toBeInstanceOf(DomainError);
	expect(error).toMatchObject(shape);
	return error as DomainError;
};

describe("KioskService.create", () => {
	it("creates the kiosk waiting for activation, without code", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem Entrada",
			paperWidth: 58,
		});
		expect(kiosk).toMatchObject({
			organizationId: t.organizationId,
			storeId: t.store.id,
			status: "pending_activation",
			code: null,
			printerModel: "Epson TM-T20X",
			screenInches: 15.6,
			orientation: "vertical",
			paperWidth: 58,
			lastSeenAt: null,
		});
		expect(t.events.events).toEqual([
			{
				type: "kiosk.created",
				organizationId: t.organizationId,
				payload: { kioskId: kiosk.id, storeId: t.store.id },
			},
		]);
	});

	it("refuses an inactive or unknown store on storeId", async () => {
		const t = createKiosksTestbed();
		const inactive = t.stores.add(t.organizationId, { status: "inactive" });
		const error = await expectError(
			t.module.kiosks.create(t.organizationId, {
				storeId: inactive.id,
				name: "Totem",
			}),
			{ code: "invalid_input" },
		);
		expect(error.errors).toEqual([
			{
				path: "storeId",
				message: "Selecione uma loja ativa.",
				code: "inactive",
			},
		]);
		const unknown = await expectError(
			t.module.kiosks.create(t.organizationId, {
				storeId: randomUUIDv7(),
				name: "Totem",
			}),
			{ code: "invalid_input" },
		);
		expect(unknown.errors?.[0]?.code).toBe("not_found");
		expect(t.events.events).toEqual([]);
	});

	it("validates the input", async () => {
		const t = createKiosksTestbed();
		await expectError(t.module.kiosks.create(t.organizationId, { name: "" }), {
			code: "invalid_input",
		});
	});
});

describe("KioskService.update", () => {
	it("changes the tracked fields and publishes them", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		t.clock.advance();
		const other = t.stores.add(t.organizationId);
		const updated = await t.module.kiosks.update(t.organizationId, kiosk.id, {
			name: "Totem Caixa",
			storeId: other.id,
			screenInches: 21.5,
		});
		expect(updated).toMatchObject({
			name: "Totem Caixa",
			storeId: other.id,
			screenInches: 21.5,
		});
		expect(updated.updatedAt.getTime()).toBeGreaterThan(
			kiosk.updatedAt.getTime(),
		);
		expect(t.events.events.at(-1)).toMatchObject({
			type: "kiosk.updated",
			payload: {
				kioskId: kiosk.id,
				changes: {
					name: { from: "Totem", to: "Totem Caixa" },
					storeId: { from: t.store.id, to: other.id },
					screenInches: { from: 15.6, to: 21.5 },
				},
			},
		});
	});

	it("is a no-op without changes", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		const same = await t.module.kiosks.update(t.organizationId, kiosk.id, {
			name: "Totem",
		});
		expect(same).toEqual(kiosk);
		expect(t.events.types()).toEqual(["kiosk.created"]);
	});

	it("refuses moving to an inactive store", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		const inactive = t.stores.add(t.organizationId, { status: "inactive" });
		await expectError(
			t.module.kiosks.update(t.organizationId, kiosk.id, {
				storeId: inactive.id,
			}),
			{ code: "invalid_input" },
		);
	});

	it("404 for another organization's kiosk", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		await expectError(
			t.module.kiosks.update(randomUUIDv7(), kiosk.id, { name: "X" }),
			{ code: "not_found", status: 404 },
		);
	});
});

describe("KioskService.activate", () => {
	it("licenses in homologation: active, plan, payment and a 10-hex code", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		const active = await t.module.kiosks.activate(t.organizationId, kiosk.id, {
			plan: "annual",
			paymentMethod: "credit_card",
		});
		expect(active).toMatchObject({
			status: "active",
			licensePlan: "annual",
			paymentMethod: "credit_card",
			activatedAt: t.clock.now(),
		});
		expect(active.code).toMatch(/^[0-9A-F]{10}$/);
		expect(t.events.events.at(-1)).toEqual({
			type: "kiosk.activated",
			organizationId: t.organizationId,
			payload: {
				kioskId: kiosk.id,
				storeId: t.store.id,
				plan: "annual",
				paymentMethod: "credit_card",
			},
		});
	});

	it("retries the code on collision", async () => {
		const t = createKiosksTestbed({
			generateKioskCode: sequence("AAAAAAAAAA", "AAAAAAAAAA", "BBBBBBBBBB"),
		});
		const first = await t.activeKiosk();
		const second = await t.activeKiosk({ name: "Totem 2" });
		expect(first.code).toBe("AAAAAAAAAA");
		expect(second.code).toBe("BBBBBBBBBB");
	});

	it("gives up after repeated collisions", async () => {
		const t = createKiosksTestbed({
			generateKioskCode: sequence("CCCCCCCCCC"),
		});
		await t.activeKiosk();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem 2",
		});
		await expectError(
			t.module.kiosks.activate(t.organizationId, kiosk.id, {
				plan: "monthly",
				paymentMethod: "pix",
			}),
			{ code: "conflict" },
		);
		expect((await t.module.kiosks.get(t.organizationId, kiosk.id)).status).toBe(
			"pending_activation",
		);
	});

	it("refuses a kiosk already activated", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		await expectError(
			t.module.kiosks.activate(t.organizationId, kiosk.id, {
				plan: "monthly",
				paymentMethod: "pix",
			}),
			{ code: "invalid_transition", status: 409 },
		);
	});

	it("refuses when the store became inactive", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		t.stores.set(t.organizationId, { ...t.store, status: "inactive" });
		await expectError(
			t.module.kiosks.activate(t.organizationId, kiosk.id, {
				plan: "monthly",
				paymentMethod: "pix",
			}),
			{ code: "invalid_input" },
		);
	});

	it("validates plan and payment", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		await expectError(
			t.module.kiosks.activate(t.organizationId, kiosk.id, { plan: "weekly" }),
			{ code: "invalid_input" },
		);
	});
});

describe("KioskService.changeStatus", () => {
	it("inactivates and reactivates an activated kiosk", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		const inactive = await t.module.kiosks.changeStatus(
			t.organizationId,
			kiosk.id,
			{
				status: "inactive",
			},
		);
		expect(inactive.status).toBe("inactive");
		expect(inactive.code).toBe(kiosk.code);
		const active = await t.module.kiosks.changeStatus(
			t.organizationId,
			kiosk.id,
			{
				status: "active",
			},
		);
		expect(active.status).toBe("active");
		expect(t.events.events.slice(-2).map((e) => e.payload)).toEqual([
			{ kioskId: kiosk.id, from: "active", to: "inactive" },
			{ kioskId: kiosk.id, from: "inactive", to: "active" },
		]);
	});

	it("refuses a kiosk waiting for activation with a fix", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		const error = await expectError(
			t.module.kiosks.changeStatus(t.organizationId, kiosk.id, {
				status: "active",
			}),
			{
				code: "invalid_transition",
				message: "O Totem ainda aguarda ativação.",
			},
		);
		expect(error.fix).toContain("Ative o Totem");
	});

	it("refuses the same status", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		await expectError(
			t.module.kiosks.changeStatus(t.organizationId, kiosk.id, {
				status: "active",
			}),
			{ code: "invalid_transition", message: "O Totem já está habilitado." },
		);
		await t.module.kiosks.changeStatus(t.organizationId, kiosk.id, {
			status: "inactive",
		});
		await expectError(
			t.module.kiosks.changeStatus(t.organizationId, kiosk.id, {
				status: "inactive",
			}),
			{ message: "O Totem já está inativo." },
		);
	});
});

describe("KioskService.delete", () => {
	it("deletes a kiosk waiting for activation", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		await t.module.kiosks.delete(t.organizationId, kiosk.id);
		await expectError(t.module.kiosks.get(t.organizationId, kiosk.id), {
			code: "not_found",
		});
		expect(t.events.types()).toEqual(["kiosk.created", "kiosk.deleted"]);
	});

	it("409 with a fix once activated", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		const error = await expectError(
			t.module.kiosks.delete(t.organizationId, kiosk.id),
			{
				code: "conflict",
				status: 409,
			},
		);
		expect(error.fix).toBe(
			"Inative o Totem: ele mantém o histórico de impressões.",
		);
		expect(t.events.types()).not.toContain("kiosk.deleted");
	});

	it("publishes nothing when the write fails", async () => {
		const uow = new InMemoryUnitOfWork();
		const t = createKiosksTestbed({ uow });
		const kiosk = await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Totem",
		});
		uow.failNext("kiosks.delete");
		await expect(
			t.module.kiosks.delete(t.organizationId, kiosk.id),
		).rejects.toThrow("injected failure");
		expect(t.events.types()).toEqual(["kiosk.created"]);
		expect(await t.module.kiosks.get(t.organizationId, kiosk.id)).toBeDefined();
	});
});

describe("KioskService.list and summary", () => {
	it("lists with filters and counts per status", async () => {
		const t = createKiosksTestbed();
		await t.module.kiosks.create(t.organizationId, {
			storeId: t.store.id,
			name: "Caixa",
		});
		const active = await t.activeKiosk({ name: "Entrada" });
		const inactive = await t.activeKiosk({ name: "Fundos" });
		await t.module.kiosks.changeStatus(t.organizationId, inactive.id, {
			status: "inactive",
		});
		const page = await t.module.kiosks.list(
			t.organizationId,
			{ status: ["active"] },
			{ field: "name", direction: "asc" },
			{ limit: 10 },
		);
		expect(page.items.map((k) => k.id)).toEqual([active.id]);
		expect(await t.module.kiosks.summary(t.organizationId)).toEqual({
			total: 3,
			active: 1,
			pendingActivation: 1,
			inactive: 1,
		});
	});
});
