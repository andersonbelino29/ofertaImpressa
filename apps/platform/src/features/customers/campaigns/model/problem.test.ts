import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { aiErrorMessage, campaignFieldErrors } from "./problem";

const problem = (extra: Partial<ConstructorParameters<typeof ApiError>[0]>) =>
	new ApiError({
		code: "invalid_input",
		title: "Invalid input",
		status: 400,
		...extra,
	});

describe("campaignFieldErrors", () => {
	it("keeps the first error of each form field", () => {
		expect(
			campaignFieldErrors(
				problem({
					errors: [
						{ path: "storeId", message: "Loja não encontrada." },
						{ path: "storeId", message: "outra" },
						{
							path: "scheduledAt",
							message: "Escolha uma data e horário no futuro.",
						},
						{ path: "cursor", message: "x" },
					],
				}),
			),
		).toEqual([
			{ name: "storeId", message: "Loja não encontrada." },
			{ name: "scheduledAt", message: "Escolha uma data e horário no futuro." },
		]);
	});
});

describe("aiErrorMessage", () => {
	it("shows the API's Portuguese title, the fallback otherwise", () => {
		const rate = problem({
			code: "ai_rate_limited",
			status: 429,
			title: "A IA atingiu o limite.",
		});
		expect(aiErrorMessage(rate, "fallback")).toBe("A IA atingiu o limite.");
		expect(
			aiErrorMessage(problem({ code: "internal", status: 502 }), "fallback"),
		).toBe("fallback");
		expect(
			aiErrorMessage(problem({ code: "network_error", status: 0 }), "fallback"),
		).toBe("fallback");
		expect(aiErrorMessage(new Error("x"), "fallback")).toBe("fallback");
		expect(aiErrorMessage(null, "fallback")).toBe("fallback");
		expect(
			aiErrorMessage(
				problem({ code: "x", status: 400, title: "" }),
				"fallback",
			),
		).toBe("fallback");
	});
});
