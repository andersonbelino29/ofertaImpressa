import {
	NAME_PLACEHOLDER,
	renderMessage,
	STORE_PLACEHOLDER,
} from "../welcome/welcome-message";

export const TEMPLATE_CATEGORIES = ["marketing", "utility"] as const;
export type WhatsappTemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const TEMPLATE_STATUSES = [
	"pending",
	"approved",
	"rejected",
	"paused",
	"disabled",
] as const;
export type WhatsappTemplateStatus = (typeof TEMPLATE_STATUSES)[number];

/** What fills each `{{n}}` of the body sent to Meta, in order. */
export type WhatsappTemplateVariable = "name" | "store";

/**
 * A message template submitted to Meta through D-API. `body` keeps the text as
 * the user wrote it (`[NOME]`, `[LOJA]`); `variables` says what each `{{n}}`
 * stands for.
 */
export type WhatsappTemplate = {
	id: string;
	organizationId: string;
	/** snake_case, as Meta requires. */
	name: string;
	language: string;
	category: WhatsappTemplateCategory;
	status: WhatsappTemplateStatus;
	body: string;
	variables: WhatsappTemplateVariable[];
	createdAt: Date;
	updatedAt: Date;
};

export type NewWhatsappTemplate = Omit<WhatsappTemplate, "id">;

export type WhatsappTemplatePatch = Partial<
	Pick<WhatsappTemplate, "status" | "updatedAt">
>;

export const DEFAULT_TEMPLATE_LANGUAGE = "pt_BR";

const EXAMPLE_VALUES: Record<WhatsappTemplateVariable, string> = {
	name: "Maria",
	store: "Mercado Centro",
};

export type CompiledTemplate = {
	/** `[NOME]`/`[LOJA]` replaced by `{{1}}`, `{{2}}`… (one number per occurrence). */
	bodyText: string;
	variables: WhatsappTemplateVariable[];
	/** One example per placeholder, which Meta requires on submission. */
	examples: string[];
};

const PLACEHOLDER_PATTERN = new RegExp(
	`(${escapeRegExp(NAME_PLACEHOLDER)}|${escapeRegExp(STORE_PLACEHOLDER)})`,
	"g",
);

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Turns the user's text into the Meta body. Pure. */
export function compileTemplateBody(body: string): CompiledTemplate {
	const variables: WhatsappTemplateVariable[] = [];
	const bodyText = body.replace(PLACEHOLDER_PATTERN, (match) => {
		variables.push(match === NAME_PLACEHOLDER ? "name" : "store");
		return `{{${variables.length}}}`;
	});
	return {
		bodyText,
		variables,
		examples: variables.map((variable) => EXAMPLE_VALUES[variable]),
	};
}

export type RecipientValues = { name: string; storeName: string };

/** The `{{n}}` values for one recipient, in order. */
export function templateVariableValues(
	variables: readonly WhatsappTemplateVariable[],
	recipient: RecipientValues,
): string[] {
	return variables.map((variable) =>
		variable === "name" ? recipient.name : recipient.storeName,
	);
}

/** What the recipient reads: the user's text with the values in place. */
export function renderTemplate(
	template: Pick<WhatsappTemplate, "body">,
	recipient: RecipientValues,
): string {
	return renderMessage(template.body, recipient);
}

/** Meta's review status (any case, any wording) → ours; `pending` when unknown. */
export function normalizeTemplateStatus(raw: unknown): WhatsappTemplateStatus {
	const value = typeof raw === "string" ? raw.trim().toLowerCase() : "";
	if (value === "approved") return "approved";
	if (value === "rejected") return "rejected";
	if (value === "paused") return "paused";
	if (value === "disabled") return "disabled";
	return "pending";
}

/** Only an approved template can be sent. */
export function isSendable(template: Pick<WhatsappTemplate, "status">) {
	return template.status === "approved";
}
