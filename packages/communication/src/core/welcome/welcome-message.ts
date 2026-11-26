export const NAME_PLACEHOLDER = "[NOME]";
export const STORE_PLACEHOLDER = "[LOJA]";
export const PLACEHOLDERS = [NAME_PLACEHOLDER, STORE_PLACEHOLDER] as const;
export type Placeholder = (typeof PLACEHOLDERS)[number];

export const DEFAULT_WELCOME_MESSAGE =
	"Olá [NOME], agradecemos pela visita no [LOJA] e ficamos felizes que você queira receber nossas ofertas em primeira mão. Em breve você receberá as ofertas.";

export const WELCOME_BODY_MAX = 1000;

/** Welcome text of a store (stored only once it was saved). */
export type WelcomeMessage = {
	organizationId: string;
	storeId: string;
	body: string;
	updatedAt: Date;
};

/** What the screens see: the saved text or the default one. */
export type WelcomeMessageView = {
	storeId: string;
	body: string;
	isDefault: boolean;
	updatedAt: Date | null;
};

export function welcomeView(
	storeId: string,
	saved: WelcomeMessage | null,
): WelcomeMessageView {
	return saved
		? {
				storeId,
				body: saved.body,
				isDefault: false,
				updatedAt: saved.updatedAt,
			}
		: {
				storeId,
				body: DEFAULT_WELCOME_MESSAGE,
				isDefault: true,
				updatedAt: null,
			};
}

/** Replaces every `[NOME]` and `[LOJA]` of `body`. Pure. */
export function renderMessage(
	body: string,
	values: { name: string; storeName: string },
): string {
	return body
		.replaceAll(NAME_PLACEHOLDER, values.name)
		.replaceAll(STORE_PLACEHOLDER, values.storeName);
}

/** Placeholders `original` has that `rewritten` lost. */
export function lostPlaceholders(
	original: string,
	rewritten: string,
): Placeholder[] {
	return PLACEHOLDERS.filter(
		(placeholder) =>
			original.includes(placeholder) && !rewritten.includes(placeholder),
	);
}
