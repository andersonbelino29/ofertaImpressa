import { describe, expect, it } from "bun:test";
import { createUnavailableTextModel } from "@offer-hub/ai";
import { FakeTextModel } from "@offer-hub/ai/testing";
import {
	createAiDescriptionNormalizer,
	NORMALIZER_JSON_SCHEMA,
} from "./ai-description-normalizer";

describe("AiDescriptionNormalizer", () => {
	it("sends only sku, description and category, and maps the answer", async () => {
		const model = new FakeTextModel().reply(
			JSON.stringify({
				items: [
					{
						sku: 1001,
						displayDescription: "Cerveja Heineken Long Neck 330ml",
						category: "Bebidas",
					},
				],
			}),
		);
		const normalizer = createAiDescriptionNormalizer(model);
		expect(normalizer.provider).toBe("fake");
		expect(normalizer.model).toBe("fake-model");
		expect(normalizer.isConfigured()).toBe(true);
		const result = await normalizer.normalize([
			{
				sku: "1001",
				description: "CERV HEIN LN 330ML",
				currentCategory: "Mercearia",
			},
		]);
		expect(result).toEqual([
			{
				sku: "1001",
				description: "Cerveja Heineken Long Neck 330ml",
				category: "Bebidas",
			},
		]);
		const request = model.requests[0];
		expect(request?.system).toContain(
			'"FRALD BOV RESF KG" -> "Fraldinha Bovina Resfriada" | Açougue',
		);
		expect(request?.system).toContain("Frios e Laticínios");
		expect(request?.prompt).toBe(
			'ITENS:\n[{"sku":"1001","description":"CERV HEIN LN 330ML","currentCategory":"Mercearia"}]',
		);
		expect(request?.prompt).not.toContain("price");
		expect((request as { jsonSchema?: unknown }).jsonSchema).toBe(
			NORMALIZER_JSON_SCHEMA,
		);
	});

	it("fails with the model error when the answer is not the expected JSON", async () => {
		const normalizer = createAiDescriptionNormalizer(
			new FakeTextModel().reply("{}"),
		);
		await expect(
			normalizer.normalize([
				{ sku: "1", description: "X", currentCategory: "Outros" },
			]),
		).rejects.toMatchObject({ code: "ai_invalid_response" });
	});

	it("reports an unconfigured model", () => {
		const normalizer = createAiDescriptionNormalizer(
			createUnavailableTextModel(),
		);
		expect(normalizer.isConfigured()).toBe(false);
		expect(normalizer.model).toBeNull();
	});
});
