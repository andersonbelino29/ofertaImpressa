export const LAYOUT_STYLES = ["classic", "minimal", "contrast"] as const;
export type LayoutStyle = (typeof LAYOUT_STYLES)[number];

export const LAYOUT_LIMITS = { title: 48, message: 160, buttonLabel: 48 };

/** Visual identity of the Totem screen (what the HOME step shows). */
export type LayoutFields = {
	style: LayoutStyle;
	title: string;
	message: string;
	buttonLabel: string;
	primaryColor: string;
	secondaryColor: string;
	logoUrl: string | null;
};

/** A saved row: `kioskId = null` is the store default. */
export type KioskLayout = LayoutFields & {
	id: string;
	organizationId: string;
	storeId: string;
	kioskId: string | null;
	updatedAt: Date;
};

export type NewKioskLayout = Omit<KioskLayout, "id">;

export const DEFAULT_LAYOUT: LayoutFields = {
	style: "classic",
	title: "OFERTAS DO DIA",
	message: "Confira as ofertas que preparamos para você.",
	buttonLabel: "IMPRIMIR OFERTAS",
	primaryColor: "#078738",
	secondaryColor: "#0bb34b",
	logoUrl: null,
};

/** Where the resolved layout came from: the kiosk's own row, the store default or none. */
export type LayoutSource = "kiosk" | "store" | "default";

export type StoreBranding = {
	primaryColor: string | null;
	secondaryColor: string | null;
	logoUrl: string | null;
};

export type ResolvedLayout = LayoutFields & { source: LayoutSource };

type Candidate = Partial<LayoutFields> | null | undefined;

function pick<K extends keyof LayoutFields>(
	key: K,
	candidates: Candidate[],
): LayoutFields[K] {
	for (const candidate of candidates) {
		const value = candidate?.[key];
		if (value !== null && value !== undefined && value !== "")
			return value as LayoutFields[K];
	}
	return DEFAULT_LAYOUT[key];
}

/**
 * Field by field: kiosk row → store default row → store branding (colors and
 * logo) → built-in defaults.
 */
export function resolveLayout(input: {
	kiosk?: Candidate;
	store?: Candidate;
	branding?: StoreBranding | null;
}): ResolvedLayout {
	const branding: Candidate = input.branding
		? {
				primaryColor: input.branding.primaryColor ?? undefined,
				secondaryColor: input.branding.secondaryColor ?? undefined,
				logoUrl: input.branding.logoUrl,
			}
		: null;
	const candidates = [input.kiosk, input.store, branding];
	return {
		style: pick("style", candidates),
		title: pick("title", candidates),
		message: pick("message", candidates),
		buttonLabel: pick("buttonLabel", candidates),
		primaryColor: pick("primaryColor", candidates),
		secondaryColor: pick("secondaryColor", candidates),
		logoUrl: pick("logoUrl", candidates),
		source: input.kiosk ? "kiosk" : input.store ? "store" : "default",
	};
}

export function isHexColor(value: string): boolean {
	return /^#[0-9a-fA-F]{6}$/.test(value);
}

function channel(value: number): number {
	const c = value / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of `#RRGGBB`. */
export function luminance(hex: string): number {
	const n = Number.parseInt(hex.slice(1), 16);
	return (
		0.2126 * channel((n >> 16) & 255) +
		0.7152 * channel((n >> 8) & 255) +
		0.0722 * channel(n & 255)
	);
}

/** Text color readable on `background`: dark green ink on light colors, white otherwise. */
export function contrastColor(background: string): "#102c20" | "#ffffff" {
	if (!isHexColor(background)) return "#ffffff";
	return luminance(background) > 0.179 ? "#102c20" : "#ffffff";
}
