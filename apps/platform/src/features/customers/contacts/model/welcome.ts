export const WELCOME_PLACEHOLDERS = ["[NOME]", "[LOJA]"] as const;
export type WelcomePlaceholder = (typeof WELCOME_PLACEHOLDERS)[number];

export const WELCOME_MAX = 1000;

export const DEFAULT_WELCOME_MESSAGE =
	"Olá [NOME], agradecemos pela visita no [LOJA] e ficamos felizes que você queira receber nossas ofertas em primeira mão. Em breve você receberá as ofertas.";

/** Live preview: `[NOME]`/`[LOJA]` replaced by a sample (case-insensitive). */
export function renderWelcomePreview(
	body: string,
	sample: { name: string; store: string },
) {
	return body
		.replace(/\[NOME\]/gi, sample.name)
		.replace(/\[LOJA\]/gi, sample.store);
}

/** Inserts `token` at the caret (or the end) and returns the new caret position. */
export function insertAt(
	body: string,
	token: string,
	start: number | null | undefined,
	end: number | null | undefined,
) {
	const from = Math.max(0, Math.min(start ?? body.length, body.length));
	const to = Math.max(from, Math.min(end ?? from, body.length));
	const next = body.slice(0, from) + token + body.slice(to);
	return { body: next, caret: from + token.length };
}

/** Placeholders the body is missing (the AI must keep both). */
export function missingPlaceholders(body: string): WelcomePlaceholder[] {
	return WELCOME_PLACEHOLDERS.filter(
		(token) => !body.toUpperCase().includes(token),
	);
}
