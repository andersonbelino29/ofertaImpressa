import {
	contrastColor,
	isHexColor,
	luminance as relativeLuminance,
} from "@offer-hub/kiosks";

/** Relative luminance (WCAG) of a `#rrggbb` color; `null` when it isn't one. */
export function luminance(hex: string): number | null {
	if (!isHexColor(hex)) return null;
	return relativeLuminance(hex);
}

/**
 * Text over a brand color — same rule as the Totem runtime (`contrastColor`).
 */
export function contrastText(hex: string): string {
	return contrastColor(hex);
}
