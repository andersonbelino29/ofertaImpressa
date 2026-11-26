import { aiError, stripFences, type TextModel } from "@offer-hub/ai";
import { DomainError, parse } from "@offer-hub/kernel";
import { lostPlaceholders } from "../welcome/welcome-message";
import {
	campaignCopyInputSchema,
	improveWelcomeInputSchema,
} from "./copywriting.schemas";
import {
	CAMPAIGN_COPY_SYSTEM,
	COPY_MAX_OUTPUT_TOKENS,
	COPY_TEMPERATURE,
	campaignCopyPrompt,
	WELCOME_IMPROVE_SYSTEM,
	welcomeImprovePrompt,
} from "./prompts";

export const PLACEHOLDERS_CHANGED =
	"A IA alterou os campos [NOME]/[LOJA]. Tente novamente.";

/** Text of a model answer without fences, wrapping quotes or blank edges. */
export function cleanCopy(text: string): string {
	const trimmed = stripFences(text).trim();
	const quoted = /^(["“])([\s\S]*)(["”])$/.exec(trimmed);
	return (quoted ? (quoted[2] ?? "") : trimmed).trim();
}

export type CopywritingDeps = { model: TextModel };

/** Texts written with AI. Model failures pass through as Portuguese DomainErrors. */
export class CopywritingService {
	constructor(private readonly deps: CopywritingDeps) {}

	/** Rewrites a welcome message keeping `[NOME]` and `[LOJA]` exactly. */
	async improveWelcome(raw: unknown): Promise<{ body: string }> {
		const { body } = parse(improveWelcomeInputSchema, raw);
		const improved = await this.generate(
			WELCOME_IMPROVE_SYSTEM,
			welcomeImprovePrompt(body),
		);
		const lost = lostPlaceholders(body, improved);
		if (lost.length > 0) {
			throw new DomainError("ai_placeholders_changed", PLACEHOLDERS_CHANGED, {
				status: 502,
				fix: PLACEHOLDERS_CHANGED,
				details: { lost },
			});
		}
		return { body: improved };
	}

	/** Short WhatsApp copy for a campaign from what the retailer described. */
	async campaignCopy(raw: unknown): Promise<{ body: string }> {
		const { context } = parse(campaignCopyInputSchema, raw);
		return {
			body: await this.generate(
				CAMPAIGN_COPY_SYSTEM,
				campaignCopyPrompt(context),
			),
		};
	}

	private async generate(system: string, prompt: string): Promise<string> {
		const text = cleanCopy(
			await this.deps.model.generateText({
				system,
				prompt,
				temperature: COPY_TEMPERATURE,
				maxOutputTokens: COPY_MAX_OUTPUT_TOKENS,
			}),
		);
		if (!text) throw aiError("ai_empty_response");
		return text;
	}
}
