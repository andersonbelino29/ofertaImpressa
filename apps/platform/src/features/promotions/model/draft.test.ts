import { describe, expect, it } from "vitest";
import { promotion, STORE_A } from "../testing";
import {
	clampRows,
	draftFromPromotion,
	draftItemsFrom,
	emptyDraft,
	hasHeaderErrors,
	itemError,
	MANUAL_ORIGINAL,
	manualItems,
	toItemInputs,
	validateDraft,
	validateHeader,
} from "./draft";

describe("clampRows", () => {
	it.each([
		[0, 1],
		[1, 1],
		[50, 50],
		[150, 99],
		["7", 7],
		["x", 1],
		[3.7, 3],
	])("%p → %p", (value, expected) => {
		expect(clampRows(value)).toBe(expected);
	});
});

describe("manualItems", () => {
	it("creates blank manual rows with unique keys", () => {
		const rows = manualItems(3);
		expect(rows).toHaveLength(3);
		expect(rows[0]).toMatchObject({
			originalDescription: MANUAL_ORIGINAL,
			description: "",
			category: "mercearia",
			price: "",
			unit: "UN",
		});
		expect(new Set(rows.map((r) => r.key)).size).toBe(3);
	});
});

describe("drafts from data", () => {
	it("loads a promotion with masked prices", () => {
		const draft = draftFromPromotion(promotion());
		expect(draft).toMatchObject({
			storeIds: [STORE_A],
			name: "Fim de semana",
			startsOn: "2026-09-16",
		});
		expect(draft.items[0]?.price).toBe("79,90");
	});

	it("defaults a missing unit to UN", () => {
		const [item] = draftItemsFrom([
			{
				sku: null,
				originalDescription: "X",
				description: "X",
				category: "outros",
				priceCents: 0,
				unit: "",
			},
		]);
		expect(item?.unit).toBe("UN");
		expect(item?.price).toBe("");
	});

	it("converts items back to the API shape", () => {
		const [item] = toItemInputs([
			{
				key: "k",
				sku: "1",
				originalDescription: "A",
				description: " Arroz ",
				category: "mercearia",
				price: "12,99",
				unit: " kg ",
			},
			{
				key: "k2",
				sku: null,
				originalDescription: null,
				description: "B",
				category: "outros",
				price: "",
				unit: "",
			},
		]);
		expect(item).toEqual({
			sku: "1",
			originalDescription: "A",
			description: "Arroz",
			category: "mercearia",
			priceCents: 1299,
			unit: "KG",
		});
		expect(toItemInputs(manualItems(1))[0]?.unit).toBe("UN");
	});
});

describe("validateDraft", () => {
	const valid = () =>
		emptyDraft({
			storeIds: [STORE_A],
			name: "Ofertas",
			startsOn: "2026-09-16",
			endsOn: "2026-09-18",
			items: draftItemsFrom(promotion().items),
		});

	it("accepts a complete draft", () => {
		expect(validateDraft(valid())).toEqual({});
	});

	it("lists every header error", () => {
		const errors = validateDraft(emptyDraft());
		expect(errors.storeIds).toBe("Selecione pelo menos uma loja.");
		expect(errors.name).toBe("Informe o nome da oferta (mínimo 3 caracteres).");
		expect(errors.startsOn).toBeTruthy();
		expect(errors.endsOn).toBeTruthy();
		expect(errors.items).toBe("Inclua pelo menos um item.");
		expect(hasHeaderErrors(errors)).toBe(true);
	});

	it("rejects an end before the start", () => {
		const errors = validateDraft({ ...valid(), startsOn: "2026-09-20" });
		expect(errors.endsOn).toBe("A data final não pode ser anterior à inicial.");
	});

	it("points at the item fields", () => {
		const draft = valid();
		draft.items = manualItems(1);
		const errors = validateDraft(draft);
		expect(itemError(errors, 0, "description")).toBe(
			"Informe a descrição do produto.",
		);
		expect(itemError(errors, 0, "priceCents")).toBe(
			"Informe um preço maior que zero.",
		);
		expect(hasHeaderErrors(errors)).toBe(false);
	});

	it("checks only the header before creating rows", () => {
		expect(validateHeader(valid())).toEqual({});
		expect(Object.keys(validateHeader(emptyDraft())).sort()).toEqual([
			"endsOn",
			"name",
			"startsOn",
			"storeIds",
		]);
	});
});
