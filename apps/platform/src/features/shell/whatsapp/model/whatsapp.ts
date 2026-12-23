import type {
	TemplateCategory,
	TemplateStatus,
	WhatsappConnectionStatus,
	WhatsappMode,
	WhatsappStatus,
	WhatsappTemplate,
	WhatsappTemplateInput,
} from "./types";

/** Meta only lets free text through for 24 hours after the customer's last message. */
export const SESSION_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isWhatsappConnected(status: WhatsappStatus | undefined) {
	return status?.status === "connected";
}

/** Whether the connection needs a pill, and which. */
export function connectionPill(
	status: WhatsappStatus | undefined,
	isLoading: boolean,
): "loading" | WhatsappConnectionStatus {
	if (isLoading || !status) return "loading";
	return status.status;
}

/** Templates Meta approved: the only ones that can be sent. */
export function approvedTemplates(templates: WhatsappTemplate[] | undefined) {
	return (templates ?? []).filter((template) => template.status === "approved");
}

/** D-API's name for our connection mode. */
export function sdkMode(mode: WhatsappMode): "standard" | "coexistence" {
	return mode === "coexistence" ? "coexistence" : "standard";
}

const TEMPLATE_TONE: Record<
	TemplateStatus,
	"success" | "warning" | "muted" | "destructive"
> = {
	approved: "success",
	pending: "warning",
	paused: "muted",
	disabled: "muted",
	rejected: "destructive",
};

export function templateTone(status: TemplateStatus) {
	return TEMPLATE_TONE[status];
}

/**
 * Whether free text can still be sent to this contact: their last message
 * arrived less than 24 hours ago (strict, as the API checks it).
 */
export function isWithinSession(
	messages: { direction: string; createdAt: string }[] | undefined,
	now: number,
): boolean {
	let lastInbound = Number.NEGATIVE_INFINITY;
	for (const message of messages ?? []) {
		if (message.direction !== "inbound") continue;
		const at = Date.parse(message.createdAt);
		if (at > lastInbound) lastInbound = at;
	}
	return now - lastInbound < SESSION_WINDOW_MS;
}

export const TEMPLATE_NAME_MAX = 60;
export const TEMPLATE_BODY_MAX = 1024;
const NAME_PATTERN = /^[a-z0-9_]+$/;

export type TemplateFormValues = {
	name: string;
	category: TemplateCategory;
	body: string;
};

export type TemplateFormErrors = Partial<
	Record<keyof TemplateFormValues, "required" | "nameFormat" | "tooLong">
>;

export const emptyTemplateForm: TemplateFormValues = {
	name: "",
	category: "marketing",
	body: "",
};

/** Same rules as the API (`whatsappTemplateInputSchema`), so the error shows before the request. */
export function validateTemplateForm(
	values: TemplateFormValues,
): TemplateFormErrors {
	const errors: TemplateFormErrors = {};
	const name = values.name.trim();
	if (!name) errors.name = "required";
	else if (name.length > TEMPLATE_NAME_MAX || !NAME_PATTERN.test(name))
		errors.name = "nameFormat";
	const body = values.body.trim();
	if (!body) errors.body = "required";
	else if (body.length > TEMPLATE_BODY_MAX) errors.body = "tooLong";
	return errors;
}

export function toTemplateInput(
	values: TemplateFormValues,
): WhatsappTemplateInput {
	return {
		name: values.name.trim(),
		category: values.category,
		body: values.body.trim(),
	};
}

/** Where a field error of the API lands in the template form. */
export function templateServerErrors(error: {
	errors?: { path: string; message: string }[];
}): Partial<Record<keyof TemplateFormValues, string>> {
	const result: Partial<Record<keyof TemplateFormValues, string>> = {};
	for (const { path, message } of error.errors ?? []) {
		if (path === "name" || path === "category" || path === "body")
			result[path] ??= message;
	}
	return result;
}
