import { describe, expect, it } from "vitest";
import { aiModelLine, aiPill, type IntegrationsStatus } from "./integrations";

const status = (ai: IntegrationsStatus["ai"]): IntegrationsStatus => ({
	ai,
	erpImport: "files",
	messaging: "simulated",
});

describe("integrations", () => {
	it("picks the AI pill", () => {
		expect(aiPill(undefined, true)).toBe("loading");
		expect(aiPill(undefined, false)).toBe("loading");
		expect(
			aiPill(
				status({ configured: true, provider: "gemini", model: null }),
				false,
			),
		).toBe("configured");
		expect(
			aiPill(
				status({ configured: false, provider: "none", model: null }),
				false,
			),
		).toBe("pending");
	});

	it("describes the provider and model", () => {
		expect(aiModelLine(undefined, "Seleção automática")).toBe(
			"Gemini · Seleção automática",
		);
		expect(
			aiModelLine(
				status({
					configured: true,
					provider: "gemini",
					model: "gemini-2.5-flash",
				}),
				"x",
			),
		).toBe("Gemini · gemini-2.5-flash");
		expect(
			aiModelLine(
				status({ configured: true, provider: "fake", model: null }),
				"auto",
			),
		).toBe("fake · auto");
	});
});
