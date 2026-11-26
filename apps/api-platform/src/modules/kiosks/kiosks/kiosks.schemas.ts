import {
	csvEnumQuery,
	csvUuidQuery,
	pageQuerySchema,
	sortQuery,
	textQuery,
} from "@offer-hub/http";
import {
	KIOSK_ORIENTATIONS,
	KIOSK_SORT_FIELDS,
	KIOSK_STATUSES,
	type Kiosk,
	type KioskFilter,
	LICENSE_PLANS,
	PAYMENT_METHODS,
	PRINTER_MODELS,
} from "@offer-hub/kiosks";
import { z } from "zod";

export const idParamsSchema = z.object({ id: z.uuid() });

export const kioskSort = sortQuery(KIOSK_SORT_FIELDS, "name:asc");

export const kioskListQuerySchema = pageQuerySchema.extend({
	search: textQuery().describe("Name (contains, case-insensitive)"),
	status: csvEnumQuery(KIOSK_STATUSES),
	storeId: csvUuidQuery,
	sort: kioskSort.schema,
});

export function kioskFilterOf(
	query: z.infer<typeof kioskListQuerySchema>,
): KioskFilter {
	return {
		search: query.search || undefined,
		status: query.status,
		storeIds: query.storeId,
	};
}

export const kioskSchema = z
	.object({
		id: z.uuid(),
		storeId: z.uuid(),
		name: z.string(),
		code: z
			.string()
			.nullable()
			.describe("License code (10 hex), generated on activation"),
		status: z.enum(KIOSK_STATUSES),
		licensePlan: z.enum(LICENSE_PLANS).nullable(),
		paymentMethod: z.enum(PAYMENT_METHODS).nullable(),
		activatedAt: z.iso.datetime().nullable(),
		printerModel: z.enum(PRINTER_MODELS),
		screenInches: z.number(),
		orientation: z.enum(KIOSK_ORIENTATIONS),
		paperWidth: z.union([z.literal(58), z.literal(80)]),
		lastSeenAt: z.iso
			.datetime()
			.nullable()
			.describe("Last snapshot of the paired device (heartbeat)"),
		createdAt: z.iso.datetime(),
		updatedAt: z.iso.datetime(),
	})
	.meta({ id: "Kiosk" });

export const kiosksSummarySchema = z
	.object({
		total: z.number().int(),
		active: z.number().int(),
		pendingActivation: z.number().int(),
		inactive: z.number().int(),
	})
	.meta({ id: "KiosksSummary" });

const iso = (date: Date | null) => (date ? date.toISOString() : null);

export function toKioskResponse(kiosk: Kiosk): z.infer<typeof kioskSchema> {
	return {
		id: kiosk.id,
		storeId: kiosk.storeId,
		name: kiosk.name,
		code: kiosk.code,
		status: kiosk.status,
		licensePlan: kiosk.licensePlan,
		paymentMethod: kiosk.paymentMethod,
		activatedAt: iso(kiosk.activatedAt),
		printerModel: kiosk.printerModel,
		screenInches: kiosk.screenInches,
		orientation: kiosk.orientation,
		paperWidth: kiosk.paperWidth,
		lastSeenAt: iso(kiosk.lastSeenAt),
		createdAt: kiosk.createdAt.toISOString(),
		updatedAt: kiosk.updatedAt.toISOString(),
	};
}
