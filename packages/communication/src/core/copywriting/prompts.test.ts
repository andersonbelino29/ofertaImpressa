import { describe, expect, it } from "bun:test";
import { campaignCopyPrompt, welcomeImprovePrompt } from "./prompts";

describe("copywriting prompts", () => {
	it("carry only what the retailer typed", () => {
		expect(welcomeImprovePrompt("Olá [NOME]")).toBe(
			"Melhore esta mensagem de boas-vindas:\n\nOlá [NOME]",
		);
		expect(campaignCopyPrompt("Picanha na quinta")).toBe(
			"Contexto da campanha:\n\nPicanha na quinta",
		);
	});
});
