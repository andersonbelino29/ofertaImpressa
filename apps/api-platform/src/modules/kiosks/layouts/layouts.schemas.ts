import {
	type KioskLayout,
	LAYOUT_STYLES,
	type LayoutView,
	type ResolvedLayout,
} from "@offer-hub/kiosks";
import { z } from "zod";

export const resolvedLayoutSchema = z
	.object({
		style: z.enum(LAYOUT_STYLES),
		title: z.string(),
		message: z.string(),
		buttonLabel: z.string(),
		primaryColor: z.string(),
		secondaryColor: z.string(),
		logoUrl: z.string().nullable(),
		source: z
			.enum(["kiosk", "store", "default"])
			.describe("Which saved row the layout came from"),
	})
	.meta({ id: "ResolvedKioskLayout" });

export const layoutViewSchema = z
	.object({
		storeId: z.uuid(),
		kioskId: z.uuid().nullable(),
		layout: resolvedLayoutSchema,
		updatedAt: z.iso.datetime().nullable(),
	})
	.meta({ id: "KioskLayoutView" });

export const savedLayoutSchema = z
	.object({
		id: z.uuid(),
		storeId: z.uuid(),
		kioskId: z.uuid().nullable(),
		style: z.enum(LAYOUT_STYLES),
		title: z.string(),
		message: z.string(),
		buttonLabel: z.string(),
		primaryColor: z.string(),
		secondaryColor: z.string(),
		logoUrl: z.string().nullable(),
		updatedAt: z.iso.datetime(),
	})
	.meta({ id: "KioskLayout" });

export function toResolvedLayoutResponse(
	layout: ResolvedLayout,
): z.infer<typeof resolvedLayoutSchema> {
	return {
		style: layout.style,
		title: layout.title,
		message: layout.message,
		buttonLabel: layout.buttonLabel,
		primaryColor: layout.primaryColor,
		secondaryColor: layout.secondaryColor,
		logoUrl: layout.logoUrl,
		source: layout.source,
	};
}

export function toLayoutViewResponse(
	view: LayoutView,
): z.infer<typeof layoutViewSchema> {
	return {
		storeId: view.storeId,
		kioskId: view.kioskId,
		layout: toResolvedLayoutResponse(view.layout),
		updatedAt: view.updatedAt?.toISOString() ?? null,
	};
}

export function toSavedLayoutResponse(
	layout: KioskLayout,
): z.infer<typeof savedLayoutSchema> {
	return {
		id: layout.id,
		storeId: layout.storeId,
		kioskId: layout.kioskId,
		style: layout.style,
		title: layout.title,
		message: layout.message,
		buttonLabel: layout.buttonLabel,
		primaryColor: layout.primaryColor,
		secondaryColor: layout.secondaryColor,
		logoUrl: layout.logoUrl,
		updatedAt: layout.updatedAt.toISOString(),
	};
}
