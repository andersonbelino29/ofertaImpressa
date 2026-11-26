import { describe, expect, it } from "bun:test";
import { createTextModel } from "./create-text-model";
import { statusOf } from "./text-model";

describe("createTextModel", () => {
	it("is not configured without a key, and every call says so", async () => {
		const model = createTextModel({ GEMINI_API_KEY: "  " });
		expect(statusOf(model)).toEqual({
			configured: false,
			provider: "none",
			model: null,
		});
		const error = await model.generateText({ prompt: "x" }).catch((e) => e);
		expect(error.code).toBe("ai_not_configured");
		expect(error.status).toBe(503);
		expect(error.message).toContain("IA não configurada");
		await expect(
			model.generateJson({ prompt: "x", schema: {} as never }),
		).rejects.toMatchObject({ code: "ai_not_configured" });
	});

	it("uses Gemini with the fixed model when a key is set", () => {
		const model = createTextModel({
			GEMINI_API_KEY: "key",
			GEMINI_MODEL: " gemini-2.5-flash ",
		});
		expect(statusOf(model)).toEqual({
			configured: true,
			provider: "gemini",
			model: "gemini-2.5-flash",
		});
	});

	it("leaves the model to auto-selection when GEMINI_MODEL is empty", () => {
		expect(
			createTextModel({ GEMINI_API_KEY: "key", GEMINI_MODEL: "" }).model,
		).toBeNull();
	});
});
