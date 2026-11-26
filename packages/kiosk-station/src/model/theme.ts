import {
	contrastColor,
	DEFAULT_LAYOUT,
	type LayoutStyle,
} from "@offer-hub/kiosks";

/** What the Totem screen draws (same shape as the API's resolved layout). */
export type KioskLayoutLook = {
	style: LayoutStyle;
	title: string;
	message: string;
	buttonLabel: string;
	primaryColor: string;
	secondaryColor: string;
	logoUrl: string | null;
};

export type KioskTheme = {
	/** Screen background. */
	background: string;
	/** Main text. */
	ink: string;
	/** Secondary text (message, counter, footer). */
	muted: string;
	/** Buttons: background = secondary color, text = auto-contrast. */
	button: string;
	buttonInk: string;
	/** Frame border around the screen. */
	frame: string;
};

const MINIMAL_BACKGROUND = "#f7faf8";
const CONTRAST_BACKGROUND = "#16232d";

/**
 * Colors of the three compositions: `classic` (brand primary, white text),
 * `minimal` (light background, dark text) and `contrast` (dark background).
 * Buttons always use the secondary color with a readable text color.
 */
export function kioskTheme(
	look: Pick<KioskLayoutLook, "style" | "primaryColor" | "secondaryColor">,
): KioskTheme {
	const primary = look.primaryColor || DEFAULT_LAYOUT.primaryColor;
	const secondary = look.secondaryColor || DEFAULT_LAYOUT.secondaryColor;
	const button = { button: secondary, buttonInk: contrastColor(secondary) };
	if (look.style === "minimal") {
		return {
			background: MINIMAL_BACKGROUND,
			ink: "#173b2a",
			muted: "#4b6657",
			frame: "#092d1d",
			...button,
		};
	}
	if (look.style === "contrast") {
		return {
			background: CONTRAST_BACKGROUND,
			ink: "#ffffff",
			muted: "#ffffffbf",
			frame: "#0b141a",
			...button,
		};
	}
	return {
		background: primary,
		ink: contrastColor(primary) === "#ffffff" ? "#ffffff" : "#102c20",
		muted: contrastColor(primary) === "#ffffff" ? "#ffffffbf" : "#102c20bf",
		frame: "#092d1d",
		...button,
	};
}
