import { describe, expect, it } from "bun:test";
import { aiError, createUnavailableTextModel } from "@offer-hub/ai";
import { FakeTextModel } from "@offer-hub/ai/testing";
import type { UploadedFile } from "../../core/ports";
import { createAiReportReader, REPORT_JSON_SCHEMA } from "./ai-report-reader";

const pdf: UploadedFile = {
	name: "relatorio.pdf",
	type: "application/pdf",
	size: 4,
	bytes: new TextEncoder().encode("%PDF"),
};

describe("AiReportReader", () => {
	it("sends the PDF inline and returns the promotions", async () => {
		const model = new FakeTextModel().reply(
			JSON.stringify({
				promotions: [
					{
						name: "1964 - PADARIA 16/09/2026",
						startDate: "2026-09-16",
						endDate: "2026-09-18",
						items: [
							{
								sku: 123,
								originalDescription: "PAO FRANCES KG",
								displayDescription: "Pão Francês",
								category: "Padaria",
								price: 12.99,
								unit: "KG",
							},
							{ originalDescription: "SEM SKU", price: "1,00" },
						],
					},
					{ name: "SEM DATAS" },
				],
			}),
		);
		const result = await createAiReportReader(model).readReport(pdf);
		expect(result).toEqual([
			{
				name: "1964 - PADARIA 16/09/2026",
				startDate: "2026-09-16",
				endDate: "2026-09-18",
				items: [
					{
						sku: "123",
						originalDescription: "PAO FRANCES KG",
						displayDescription: "Pão Francês",
						category: "Padaria",
						price: 12.99,
						unit: "KG",
					},
					{ sku: null, originalDescription: "SEM SKU", price: "1,00" },
				],
			},
			{ name: "SEM DATAS", startDate: "", endDate: "", items: [] },
		]);
		const request = model.requests[0];
		expect(request?.attachments).toEqual([
			{ mimeType: "application/pdf", dataBase64: "JVBERg==" },
		]);
		expect(request?.prompt).toContain('blocos iniciados por "PROMOÇÃO:"');
		expect(request?.prompt).toContain("PREÇO DE VENDA / Promoção");
		expect((request as { jsonSchema?: unknown }).jsonSchema).toBe(
			REPORT_JSON_SCHEMA,
		);
	});

	it("fails with the AI error (503) when the AI is not configured", async () => {
		await expect(
			createAiReportReader(createUnavailableTextModel()).readReport(pdf),
		).rejects.toMatchObject({ code: "ai_not_configured", status: 503 });
	});

	it("keeps 4xx AI errors as they are", async () => {
		const model = new FakeTextModel().reply(aiError("ai_rate_limited"));
		await expect(
			createAiReportReader(model).readReport(pdf),
		).rejects.toMatchObject({
			code: "ai_rate_limited",
			status: 429,
		});
	});
});
