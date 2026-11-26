import { describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import {
	createTestPromotions,
	GROUP_ID,
	itemInput,
	ORG_A,
	ORG_B,
	publishInput,
} from "../../testing/fixtures";
import { STORE_UNAVAILABLE } from "./promotion.service";

async function expectDomainError(
	promise: Promise<unknown>,
	expected: Partial<Pick<DomainError, "code" | "status" | "message">> & {
		path?: string;
		errorMessage?: string;
	},
) {
	try {
		await promise;
		throw new Error("expected a DomainError");
	} catch (error) {
		expect(error).toBeInstanceOf(DomainError);
		const domain = error as DomainError;
		if (expected.code) expect(domain.code).toBe(expected.code);
		if (expected.status) expect(domain.status).toBe(expected.status);
		if (expected.message) expect(domain.message).toBe(expected.message);
		if (expected.path)
			expect(domain.errors?.map((e) => e.path)).toContain(expected.path);
		if (expected.errorMessage)
			expect(domain.errors?.map((e) => e.message)).toContain(
				expected.errorMessage,
			);
	}
}

function setup() {
	const t = createTestPromotions();
	const centro = t.stores.add(ORG_A, { name: "Centro" });
	const bairro = t.stores.add(ORG_A, { name: "Bairro" });
	const fechada = t.stores.add(ORG_A, { name: "Fechada", status: "inactive" });
	const outra = t.stores.add(ORG_B, { name: "Outra org" });
	return { ...t, centro, bairro, fechada, outra };
}

describe("PromotionService.publish", () => {
	it("creates one promotion per store with the same group, in one go", async () => {
		const t = setup();
		const result = await t.promotions.publish(
			ORG_A,
			publishInput([t.centro.id, t.bairro.id, t.centro.id]),
		);
		expect(result.message).toBe("Promoção publicada com sucesso em 2 loja(s).");
		expect(result.promotions).toHaveLength(2);
		const [first, second] = result.promotions;
		expect(first).toMatchObject({
			organizationId: ORG_A,
			storeId: t.centro.id,
			groupId: GROUP_ID,
			name: "Ofertas da semana",
			enabled: true,
			disabledAt: null,
			source: "manual",
			status: "active",
			store: { id: t.centro.id, name: "Centro" },
		});
		expect(second?.store?.name).toBe("Bairro");
		expect(first?.items).toEqual([
			{
				position: 0,
				sku: "1001",
				originalDescription: "PIC BOV RESF KG",
				description: "Picanha Bovina Resfriada",
				category: "acougue",
				priceCents: 7990,
				unit: "KG",
			},
			{
				position: 1,
				sku: "1002",
				originalDescription: "CERV HEIN LN 330ML",
				description: "Cerveja Heineken Long Neck 330ml",
				category: "bebidas",
				priceCents: 599,
				unit: "UN",
			},
		]);
		expect(t.events.events).toEqual([
			{
				type: "promotion.published",
				organizationId: ORG_A,
				payload: {
					groupId: GROUP_ID,
					promotionIds: result.promotions.map((p) => p.id),
					storeIds: [t.centro.id, t.bairro.id],
					items: 2,
					source: "manual",
				},
			},
		]);
	});

	it("defaults items: no sku/original, unit UN; source given", async () => {
		const t = setup();
		const { promotions } = await t.promotions.publish(
			ORG_A,
			publishInput([t.centro.id], {
				source: "spreadsheet",
				startsOn: "2026-09-17",
				endsOn: "2026-09-17",
				items: [
					{
						description: "Item",
						category: "outros",
						priceCents: 1,
						sku: "",
						originalDescription: null,
					},
				],
			}),
		);
		expect(promotions[0]).toMatchObject({
			source: "spreadsheet",
			status: "scheduled",
		});
		expect(promotions[0]?.items[0]).toMatchObject({
			sku: null,
			originalDescription: null,
			unit: "UN",
		});
	});

	it.each<[string, Record<string, unknown>, string, string]>([
		[
			"no store",
			{ storeIds: [] },
			"storeIds",
			"Selecione pelo menos uma loja.",
		],
		[
			"short name",
			{ name: " ab " },
			"name",
			"Informe o nome da oferta (mínimo 3 caracteres).",
		],
		["missing start", { startsOn: undefined }, "startsOn", "Informe a data."],
		["invalid end", { endsOn: "2026-02-30" }, "endsOn", "Informe a data."],
		[
			"end before start",
			{ startsOn: "2026-09-20", endsOn: "2026-09-19" },
			"endsOn",
			"A data final não pode ser anterior à inicial.",
		],
		["no items", { items: [] }, "items", "Inclua pelo menos um item."],
		[
			"too many items",
			{ items: Array.from({ length: 501 }, () => itemInput()) },
			"items",
			"Uma oferta pode ter no máximo 500 itens.",
		],
		[
			"price zero",
			{ items: [itemInput({ priceCents: 0 })] },
			"items.0.priceCents",
			"Informe um preço maior que zero.",
		],
		[
			"blank description",
			{ items: [itemInput({ description: "  " })] },
			"items.0.description",
			"Informe a descrição do produto.",
		],
		[
			"unit too long",
			{ items: [itemInput({ unit: "UNIDADE-GRANDE" })] },
			"items.0.unit",
			"Informe a unidade (até 10 caracteres).",
		],
	])("rejects %s", async (_, overrides, path, errorMessage) => {
		const t = setup();
		await expectDomainError(
			t.promotions.publish(ORG_A, publishInput([t.centro.id], overrides)),
			{ code: "invalid_input", status: 400, path, errorMessage },
		);
		expect(t.uow.state.promotions.size).toBe(0);
		expect(t.events.events).toEqual([]);
	});

	it.each([["inactive"], ["unknown"], ["of another organization"]])(
		"rejects a store that is %s",
		async (kind) => {
			const t = setup();
			const id =
				kind === "inactive"
					? t.fechada.id
					: kind === "unknown"
						? "0190a000-0000-7000-8000-000000000999"
						: t.outra.id;
			await expectDomainError(
				t.promotions.publish(ORG_A, publishInput([t.centro.id, id])),
				{ code: "invalid_input", message: STORE_UNAVAILABLE, path: "storeIds" },
			);
			expect(t.uow.state.promotions.size).toBe(0);
		},
	);

	it("writes nothing when a store fails in the middle", async () => {
		const t = setup();
		t.uow.failNext("promotions.insert");
		await expect(
			t.promotions.publish(ORG_A, publishInput([t.centro.id, t.bairro.id])),
		).rejects.toThrow("injected failure");
		expect(t.uow.state.promotions.size).toBe(0);
		expect(t.events.events).toEqual([]);
	});
});

describe("PromotionService.update", () => {
	async function published() {
		const t = setup();
		const { promotions } = await t.promotions.publish(
			ORG_A,
			publishInput([t.centro.id]),
		);
		t.events.events.length = 0;
		t.clock.advance(60_000);
		return {
			...t,
			original: promotions[0] as NonNullable<(typeof promotions)[0]>,
		};
	}

	const change = (overrides: Record<string, unknown> = {}) => ({
		name: "Ofertas do fim de semana",
		startsOn: "2026-09-18",
		endsOn: "2026-09-20",
		items: [itemInput({ description: "Picanha", priceCents: 6990 })],
		...overrides,
	});

	it("saves this promotion only", async () => {
		const t = await published();
		const result = await t.promotions.update(ORG_A, t.original.id, change());
		expect(result.stores).toBe(1);
		expect(result.message).toBe(
			"Oferta salva em 1 loja(s). A oferta original é mantida.",
		);
		expect(result.promotion).toMatchObject({
			id: t.original.id,
			name: "Ofertas do fim de semana",
			status: "scheduled",
			store: { name: "Centro" },
		});
		expect(result.promotion.items).toHaveLength(1);
		expect(result.promotion.updatedAt).toEqual(t.clock.now());
		expect(result.promotion.createdAt).toEqual(t.original.createdAt);
		expect(t.events.types()).toEqual(["promotion.updated"]);
		expect(t.events.events[0]?.payload).toEqual({
			promotionId: t.original.id,
			groupId: GROUP_ID,
			replicatedTo: [],
		});
	});

	it("creates the copy in a new store, then updates the same copy", async () => {
		const t = await published();
		const first = await t.promotions.update(
			ORG_A,
			t.original.id,
			change({ replicateToStoreIds: [t.bairro.id, t.centro.id] }),
		);
		expect(first.stores).toBe(2);
		expect(first.message).toBe(
			"Oferta salva em 2 loja(s). A oferta original é mantida.",
		);
		const copies = [...t.uow.state.promotions.values()].filter(
			(p) => p.storeId === t.bairro.id,
		);
		expect(copies).toHaveLength(1);
		expect(copies[0]).toMatchObject({
			groupId: GROUP_ID,
			name: "Ofertas do fim de semana",
			source: "manual",
			enabled: true,
		});

		await t.promotions.update(
			ORG_A,
			t.original.id,
			change({ name: "Terceira versão", replicateToStoreIds: [t.bairro.id] }),
		);
		const again = [...t.uow.state.promotions.values()].filter(
			(p) => p.storeId === t.bairro.id,
		);
		expect(again).toHaveLength(1);
		expect(again[0]?.id).toBe(copies[0]?.id);
		expect(again[0]?.name).toBe("Terceira versão");
		expect(t.uow.state.promotions.size).toBe(2);
	});

	it("copies the disabled state to the replicas", async () => {
		const t = await published();
		await t.promotions.disable(ORG_A, t.original.id);
		await t.promotions.update(
			ORG_A,
			t.original.id,
			change({ replicateToStoreIds: [t.bairro.id] }),
		);
		const copy = [...t.uow.state.promotions.values()].find(
			(p) => p.storeId === t.bairro.id,
		);
		expect(copy?.enabled).toBe(false);
		expect(copy?.disabledAt).not.toBeNull();
	});

	it("rejects an inactive replica store and writes nothing", async () => {
		const t = await published();
		await expectDomainError(
			t.promotions.update(
				ORG_A,
				t.original.id,
				change({ replicateToStoreIds: [t.fechada.id] }),
			),
			{ message: STORE_UNAVAILABLE, path: "replicateToStoreIds" },
		);
		expect((await t.promotions.get(ORG_A, t.original.id)).name).toBe(
			"Ofertas da semana",
		);
		expect(t.events.events).toEqual([]);
	});

	it("rejects invalid input and an unknown promotion", async () => {
		const t = await published();
		await expectDomainError(
			t.promotions.update(
				ORG_A,
				t.original.id,
				change({ endsOn: "2026-09-01" }),
			),
			{ code: "invalid_input", path: "endsOn" },
		);
		await expectDomainError(
			t.promotions.update(ORG_B, t.original.id, change()),
			{
				code: "not_found",
				status: 404,
			},
		);
	});

	it("rolls back the original when a replica fails", async () => {
		const t = await published();
		t.uow.failNext("promotions.findInGroup");
		await expect(
			t.promotions.update(
				ORG_A,
				t.original.id,
				change({ replicateToStoreIds: [t.bairro.id] }),
			),
		).rejects.toThrow("injected failure");
		expect((await t.promotions.get(ORG_A, t.original.id)).name).toBe(
			"Ofertas da semana",
		);
	});
});

describe("PromotionService status changes and delete", () => {
	async function published() {
		const t = setup();
		const { promotions } = await t.promotions.publish(
			ORG_A,
			publishInput([t.centro.id]),
		);
		t.events.events.length = 0;
		return { ...t, id: (promotions[0] as { id: string }).id };
	}

	it("disables (Inativar) once", async () => {
		const t = await published();
		const disabled = await t.promotions.disable(ORG_A, t.id);
		expect(disabled).toMatchObject({ enabled: false, status: "inactive" });
		expect(disabled.disabledAt).toEqual(t.clock.now());
		const again = await t.promotions.disable(ORG_A, t.id);
		expect(again.enabled).toBe(false);
		expect(t.events.types()).toEqual(["promotion.disabled"]);
	});

	it("enables (Reativar) with a new vigência", async () => {
		const t = await published();
		await t.promotions.disable(ORG_A, t.id);
		const enabled = await t.promotions.enable(ORG_A, t.id, {
			startsOn: "2026-09-16",
			endsOn: "2026-09-30",
		});
		expect(enabled).toMatchObject({
			enabled: true,
			disabledAt: null,
			startsOn: "2026-09-16",
			endsOn: "2026-09-30",
			status: "active",
		});
		expect(t.events.events.at(-1)).toEqual({
			type: "promotion.enabled",
			organizationId: ORG_A,
			payload: {
				promotionId: t.id,
				startsOn: "2026-09-16",
				endsOn: "2026-09-30",
			},
		});
	});

	it("requires the new dates to enable", async () => {
		const t = await published();
		await expectDomainError(t.promotions.enable(ORG_A, t.id, {}), {
			code: "invalid_input",
			path: "startsOn",
		});
		await expectDomainError(
			t.promotions.enable(ORG_A, t.id, {
				startsOn: "2026-09-20",
				endsOn: "2026-09-10",
			}),
			{
				path: "endsOn",
				errorMessage: "A data final não pode ser anterior à inicial.",
			},
		);
	});

	it("deletes for good", async () => {
		const t = await published();
		await t.promotions.delete(ORG_A, t.id);
		expect(t.uow.state.promotions.size).toBe(0);
		expect(t.events.events).toEqual([
			{
				type: "promotion.deleted",
				organizationId: ORG_A,
				payload: { promotionId: t.id, groupId: GROUP_ID },
			},
		]);
	});

	it.each([["disable"], ["enable"], ["delete"], ["get"]] as const)(
		"%s answers 404 for another organization's promotion",
		async (method) => {
			const t = await published();
			const call =
				method === "enable"
					? t.promotions.enable(ORG_B, t.id, {
							startsOn: "2026-09-16",
							endsOn: "2026-09-16",
						})
					: t.promotions[method](ORG_B, t.id);
			await expectDomainError(call, { code: "not_found" });
			expect(t.uow.state.promotions.size).toBe(1);
		},
	);
});

describe("PromotionService.list and summary", () => {
	it("lists with status and store, and counts per tab", async () => {
		const t = setup();
		await t.promotions.publish(ORG_A, publishInput([t.centro.id, t.bairro.id]));
		await t.promotions.publish(
			ORG_A,
			publishInput([t.centro.id], {
				name: "Futura",
				startsOn: "2026-09-20",
				endsOn: "2026-09-21",
			}),
		);
		const page = await t.promotions.list(
			ORG_A,
			{ storeIds: [t.centro.id] },
			{ field: "name", direction: "asc" },
			{ limit: 10 },
		);
		expect(
			page.items.map((p) => [p.name, p.status, p.store?.name, p.itemCount]),
		).toEqual([
			["Futura", "scheduled", "Centro", 2],
			["Ofertas da semana", "active", "Centro", 2],
		]);
		expect(page.nextCursor).toBeNull();
		expect(await t.promotions.summary(ORG_A)).toEqual({
			pending: 0,
			active: 2,
			scheduled: 1,
			inactive: 0,
			activeItems: 4,
		});
		expect(await t.promotions.summary(ORG_A, [t.bairro.id])).toMatchObject({
			active: 1,
			scheduled: 0,
		});
		expect(await t.promotions.summary(ORG_A, [])).toMatchObject({ active: 2 });
	});

	it("shows no store when the store is gone, and an empty page", async () => {
		const t = setup();
		const empty = await t.promotions.list(
			ORG_A,
			{},
			{ field: "createdAt", direction: "desc" },
			{ limit: 5 },
		);
		expect(empty.items).toEqual([]);
		await t.promotions.publish(ORG_A, publishInput([t.centro.id]));
		const [only] = [...t.uow.state.promotions.values()];
		if (only) only.storeId = "0190a000-0000-7000-8000-000000000999";
		const page = await t.promotions.list(
			ORG_A,
			{},
			{ field: "createdAt", direction: "desc" },
			{ limit: 5 },
		);
		expect(page.items[0]?.store).toBeNull();
		expect(
			(await t.promotions.get(ORG_A, page.items[0]?.id ?? "")).store,
		).toBeNull();
	});

	it("uses the Brasília date as today", async () => {
		const t = setup();
		t.clock.advance(12 * 3600 * 1000); // 2026-09-17 00:00 in Brasília
		expect(t.promotions.today()).toBe("2026-09-16".replace("16", "17"));
	});
});
