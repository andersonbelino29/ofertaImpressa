import { describe, expect, it } from "bun:test";
import { MESSAGE_BODY_MAX, manualMessageInputSchema } from "./message.schemas";

const TEMPLATE_ID = "0190a000-0000-7000-8000-000000000001";

describe("manualMessageInputSchema", () => {
	it("accepts free text, trimmed", () => {
		expect(manualMessageInputSchema.parse({ body: "  Oi  " })).toEqual({
			body: "Oi",
		});
	});

	it("accepts a template alone", () => {
		expect(manualMessageInputSchema.parse({ templateId: TEMPLATE_ID })).toEqual(
			{
				templateId: TEMPLATE_ID,
			},
		);
	});

	it("needs a body or a template", () => {
		const result = manualMessageInputSchema.safeParse({});
		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.message).toBe("Digite uma mensagem.");
		expect(manualMessageInputSchema.safeParse({ body: "   " }).success).toBe(
			false,
		);
	});

	it("limits the length and validates the template id", () => {
		expect(
			manualMessageInputSchema.safeParse({
				body: "x".repeat(MESSAGE_BODY_MAX + 1),
			}).success,
		).toBe(false);
		expect(
			manualMessageInputSchema.safeParse({ templateId: "nope" }).success,
		).toBe(false);
	});
});
