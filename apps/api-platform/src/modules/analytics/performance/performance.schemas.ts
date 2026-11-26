import {
	DASHBOARD_ORIGINS,
	type KiosksPerformance,
	type StoresPerformance,
} from "@offer-hub/analytics";
import { z } from "zod";

const count = z.number().int().nonnegative();
const day = z.string().describe("`YYYY-MM-DD` (Brasília)");
const rate = z
	.number()
	.nullable()
	.describe("Percentage; null without impressions (shown as —)");

const period = z.object({ from: day, to: day });
const filters = z.object({
	storeId: z.uuid().nullable(),
	origin: z.enum(DASHBOARD_ORIGINS),
});

export const storesPerformanceSchema = z
	.object({
		period,
		filters,
		totals: z.object({
			stores: count.describe("Active stores in the selection"),
			impressions: count,
			newContacts: count,
			conversionRate: rate,
		}),
		stores: z.array(
			z.object({
				storeId: z.uuid(),
				name: z.string(),
				status: z.enum(["active", "inactive"]),
				logoUrl: z.string().nullable(),
				primaryColor: z.string(),
				city: z.string().nullable(),
				state: z.string().nullable(),
				impressions: count,
				newContacts: count,
				conversionRate: rate,
				activeKiosks: count,
				totalKiosks: count,
				share: rate.describe("Share of the selection's impressions"),
			}),
		),
		daily: z.array(z.object({ day, impressions: count, newContacts: count })),
	})
	.meta({ id: "StoresPerformance" });

export const kiosksPerformanceSchema = z
	.object({
		period,
		filters,
		totals: z.object({
			kiosks: count,
			active: count,
			inactive: count,
			impressions: count,
			newContacts: count,
			conversionRate: rate,
		}),
		kiosks: z.array(
			z.object({
				kioskId: z.uuid(),
				name: z.string(),
				storeId: z.uuid(),
				storeName: z.string(),
				code: z.string().nullable(),
				status: z.enum(["pending_activation", "active", "inactive"]),
				lastSeenAt: z.iso.datetime().nullable(),
				impressions: count,
				newContacts: count,
			}),
		),
		unattributedImpressions: count,
		recent: z.array(
			z.object({
				journeyId: z.uuid(),
				storeId: z.uuid(),
				storeName: z.string(),
				kioskId: z.uuid().nullable(),
				kioskName: z.string().nullable(),
				origin: z.enum(["station", "simulation"]),
				requestedAt: z.iso.datetime(),
			}),
		),
	})
	.meta({ id: "KiosksPerformance" });

export const engagementTodaySchema = z
	.object({
		interactions: count,
		yes: count,
		registered: count,
		conversionRate: z.number().describe("yes ÷ interactions × 100"),
		recurrenceRate: z.number().describe("registered ÷ interactions × 100"),
	})
	.meta({ id: "EngagementToday" });

export function toStoresPerformanceResponse(
	result: StoresPerformance,
): z.infer<typeof storesPerformanceSchema> {
	return result;
}

export function toKiosksPerformanceResponse(
	result: KiosksPerformance,
): z.infer<typeof kiosksPerformanceSchema> {
	return {
		...result,
		kiosks: result.kiosks.map((k) => ({
			...k,
			lastSeenAt: k.lastSeenAt?.toISOString() ?? null,
		})),
		recent: result.recent.map((r) => ({
			...r,
			requestedAt: r.requestedAt.toISOString(),
		})),
	};
}
