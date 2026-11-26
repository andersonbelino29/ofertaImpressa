import { LAYOUT_LIMITS, LAYOUT_STYLES } from "@offer-hub/kiosks";
import { z } from "zod";
import type { LayoutSaveInput, LayoutView } from "../../model/types";
import type { KioskLayoutLook } from "@offer-hub/kiosk-station";

export { LAYOUT_LIMITS };

/** Same limits as the API: title ≤ 48, message ≤ 160, button ≤ 48. */
export function layoutFormSchema(m: {
	required: string;
	max: (max: number) => string;
	color: string;
}) {
	const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, m.color);
	return z.object({
		style: z.enum(LAYOUT_STYLES),
		title: z
			.string()
			.trim()
			.min(1, m.required)
			.max(LAYOUT_LIMITS.title, m.max(LAYOUT_LIMITS.title)),
		message: z
			.string()
			.trim()
			.max(LAYOUT_LIMITS.message, m.max(LAYOUT_LIMITS.message)),
		buttonLabel: z
			.string()
			.trim()
			.min(1, m.required)
			.max(LAYOUT_LIMITS.buttonLabel, m.max(LAYOUT_LIMITS.buttonLabel)),
		primaryColor: color,
		secondaryColor: color,
		/** `null` = use the store's default logo. */
		logoUrl: z.string().nullable(),
	});
}

export type LayoutFormValues = z.infer<ReturnType<typeof layoutFormSchema>>;

export const LAYOUT_FORM_FIELDS = [
	"style",
	"title",
	"message",
	"buttonLabel",
	"primaryColor",
	"secondaryColor",
	"logoUrl",
] as const;

/**
 * Starting values from the resolved layout. When it came from the defaults
 * (nothing saved), the logo stays `null` so the store logo keeps applying.
 */
export function layoutToForm(
	view: LayoutView,
	storeLogoUrl: string | null = null,
): LayoutFormValues {
	const { layout } = view;
	const ownLogo =
		layout.logoUrl && layout.logoUrl !== storeLogoUrl ? layout.logoUrl : null;
	return {
		style: layout.style,
		title: layout.title,
		message: layout.message,
		buttonLabel: layout.buttonLabel,
		primaryColor: layout.primaryColor.toLowerCase(),
		secondaryColor: layout.secondaryColor.toLowerCase(),
		logoUrl: ownLogo,
	};
}

export function toLayoutInput(
	values: LayoutFormValues,
	target: { storeId: string; kioskId?: string | null },
): LayoutSaveInput {
	return {
		storeId: target.storeId,
		kioskId: target.kioskId ?? null,
		style: values.style,
		title: values.title.trim(),
		message: values.message.trim(),
		buttonLabel: values.buttonLabel.trim(),
		primaryColor: values.primaryColor.toLowerCase(),
		secondaryColor: values.secondaryColor.toLowerCase(),
		logoUrl: values.logoUrl,
	};
}

/** What the live preview draws: the form values, with the store logo as fallback. */
export function previewLook(
	values: Partial<LayoutFormValues>,
	fallback: KioskLayoutLook,
	storeLogoUrl: string | null,
): KioskLayoutLook {
	return {
		style: values.style ?? fallback.style,
		title: values.title?.trim() || fallback.title,
		message: values.message ?? fallback.message,
		buttonLabel: values.buttonLabel?.trim() || fallback.buttonLabel,
		primaryColor: values.primaryColor ?? fallback.primaryColor,
		secondaryColor: values.secondaryColor ?? fallback.secondaryColor,
		logoUrl: values.logoUrl || storeLogoUrl,
	};
}
