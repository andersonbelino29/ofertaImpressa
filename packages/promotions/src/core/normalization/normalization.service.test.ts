import { describe, expect, it } from "bun:test";
import { aiError } from "@offer-hub/ai";
import { FakeDescriptionNormalizer } from "../../testing/in-memory";
import { NormalizationService } from "./normalization.service";

const item = (overrides: Record<string, unknown> = {}) => ({
	sku: "1002",
	originalDescription: "CERV HEIN LN 330ML",
	description: "CERV HEIN LN 330ML",
	category: "mercearia",
	priceCents: 599,
	unit: "un",
	...overrides,
});

function setup() {
	const normalizer = new FakeDescriptionNormalizer();
	return { normalizer, service: new NormalizationService({ normalizer }) };
}

describe("NormalizationService", () => {
	it("uses the AI answer for description and category only", async () => {
		const { normalizer, service } = setup();
		normalizer.answer = (input) => ({
			sku: input.sku,
			description: " Cerveja Heineken Long Neck 330ml ",
			category: "Bebidas",
		});
		const result = await service.normalize({ items: [item()] });
		expect(result).toEqual({
			items: [
				{
					sku: "1002",
					originalDescription: "CERV HEIN LN 330ML",
					description: "Cerveja Heineken Long Neck 330ml",
					category: "bebidas",
					priceCents: 599,
					unit: "UN",
				},
			],
			provider: "fake",
			model: "fake-model",
			warning: null,
		});
		expect(normalizer.calls[0]).toEqual([
			{
				sku: "1002",
				description: "CERV HEIN LN 330ML",
				currentCategory: "Mercearia",
			},
		]);
	});

	it("never takes sku, original, price or unit from the AI", async () => {
		const { normalizer, service } = setup();
		normalizer.answer = () =>
			({
				sku: "1002",
				description: "Outro",
				category: "Inventada",
				priceCents: 1,
				unit: "KG",
				originalDescription: "X",
			}) as never;
		const [result] = (await service.normalize({ items: [item()] })).items;
		expect(result).toMatchObject({
			sku: "1002",
			originalDescription: "CERV HEIN LN 330ML",
			priceCents: 599,
			unit: "UN",
			category: "mercearia",
			description: "Outro",
		});
	});

	it("falls back to the local text when the AI answer is empty or missing", async () => {
		const { normalizer, service } = setup();
		normalizer.answer = (input) => ({
			sku: input.sku === "1" ? "1" : "nao-existe",
			description: "  ",
			category: "Padaria",
		});
		const { items } = await service.normalize({
			items: [
				item({ sku: "1", description: "PAO FRANCES KG" }),
				item({ sku: "2" }),
			],
		});
		expect(items.map((i) => [i.description, i.category])).toEqual([
			["Pao Frances Kg", "padaria"],
			["Cerveja Heineken Long Neck 330ml", "mercearia"],
		]);
	});

	it("matches answers by position when skus repeat or are missing", async () => {
		const { normalizer, service } = setup();
		const { items } = await service.normalize({
			items: [
				item({ sku: null, description: "A" }),
				item({ sku: null, description: "B", originalDescription: null }),
			],
		});
		expect(normalizer.calls[0]?.map((i) => i.sku)).toEqual(["1", "2"]);
		expect(
			items.map((i) => [i.sku, i.description, i.originalDescription]),
		).toEqual([
			[null, "IA A", "CERV HEIN LN 330ML"],
			[null, "IA B", "B"],
		]);
	});

	it("uses the local normalizer when the AI is not configured", async () => {
		const { normalizer, service } = setup();
		normalizer.configured = false;
		const result = await service.normalize({
			items: [item({ description: "", category: "bebidas" })],
		});
		expect(result).toEqual({
			items: [
				{
					sku: "1002",
					originalDescription: "CERV HEIN LN 330ML",
					description: "Cerveja Heineken Long Neck 330ml",
					category: "bebidas",
					priceCents: 599,
					unit: "UN",
				},
			],
			provider: "local",
			model: null,
			warning: "IA não configurada; usado normalizador local.",
		});
		expect(normalizer.calls).toEqual([]);
	});

	it.each<[string, Error, string]>([
		[
			"an AI error",
			aiError("ai_unavailable"),
			"A IA não concluiu a normalização: A IA está indisponível. Tente novamente em instantes. Usado normalizador local.",
		],
		[
			"an unexpected failure",
			new Error("boom"),
			"A IA não concluiu a normalização: resposta inesperada. Usado normalizador local.",
		],
	])("falls back to local with a warning on %s", async (_, error, warning) => {
		const { normalizer, service } = setup();
		normalizer.error = error;
		const result = await service.normalize({ items: [item()] });
		expect(result.provider).toBe("local");
		expect(result.warning).toBe(warning);
		expect(result.items[0]?.description).toBe(
			"Cerveja Heineken Long Neck 330ml",
		);
	});

	it("rejects an empty list and fills defaults", async () => {
		const { service } = setup();
		await expect(service.normalize({ items: [] })).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "items", message: "Inclua pelo menos um item." }],
		});
		const { items } = await service.normalize({
			items: [{ description: "x" }],
		});
		expect(items[0]).toMatchObject({
			category: "mercearia",
			priceCents: 0,
			unit: "UN",
			sku: null,
		});
	});
});
