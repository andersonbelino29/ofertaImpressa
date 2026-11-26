import {
	DASHBOARD_ORIGINS,
	type DashboardOverview,
} from "@offer-hub/analytics";
import { z } from "zod";

const count = z.number().int().nonnegative();
const percent = z.number().describe("Percentage (0–100, may exceed 100)");

export const variationSchema = z
	.object({
		kind: z
			.enum(["up", "down", "new", "none", "current"])
			.describe(
				"`up`/`down` with `percent`; `new` = Novo movimento; `none` = Sem variação; `current` = Estado atual",
			),
		percent: z.number().nullable(),
	})
	.meta({ id: "Variation" });

const countKpi = z.object({
	value: count,
	previous: count,
	variation: variationSchema,
	rate: percent.describe("Share of the period's impressions"),
});

const day = z.string().describe("`YYYY-MM-DD` (Brasília)");

const insightSchema = z
	.object({
		kind: z.enum([
			"store_without_offers",
			"inactive_kiosk",
			"peak_hour",
			"leader",
		]),
		storeId: z.uuid().optional(),
		kioskId: z.uuid().optional(),
		name: z.string().optional(),
		hour: z.number().int().optional(),
		impressions: count.optional(),
		newContacts: count.optional(),
	})
	.meta({ id: "DashboardInsight" });

export const dashboardOverviewSchema = z
	.object({
		period: z.object({
			from: day,
			to: day,
			days: count,
			previousFrom: day,
			previousTo: day,
		}),
		filters: z.object({
			storeId: z.uuid().nullable(),
			origin: z.enum(DASHBOARD_ORIGINS),
		}),
		today: day,
		flowToday: z.object({ coupons: count }),
		kpis: z.object({
			impressions: z.object({
				value: count,
				previous: count,
				variation: variationSchema,
				flowRate: percent.nullable(),
				flowNote: z.enum(["incomplete", "zero"]).nullable(),
			}),
			newContacts: countKpi,
			declined: countKpi,
			registered: countKpi,
			activeOffers: z.object({
				promotions: count,
				items: count,
				variation: variationSchema,
			}),
			monitoredStores: z.object({ value: count, variation: variationSchema }),
			kiosks: z.object({
				active: count,
				total: count,
				variation: variationSchema,
			}),
			contactsBase: z.object({
				value: count,
				previous: count,
				variation: variationSchema,
			}),
		}),
		daily: z.array(z.object({ day, impressions: count, newContacts: count })),
		funnel: z.object({
			impressions: count,
			answered: count,
			accepted: count,
			newContacts: count,
			registered: count,
		}),
		behavior: z.object({
			accepted: count,
			registered: count,
			declined: count,
			unanswered: count,
			answered: count,
			recurrenceRate: percent,
		}),
		hours: z.array(
			z.object({ hour: z.number().int().min(0).max(23), impressions: count }),
		),
		heatmap: z.object({
			rows: z.array(
				z.object({
					storeId: z.uuid(),
					name: z.string(),
					weekdays: z.array(count).describe("Monday = 0 … Sunday = 6"),
				}),
			),
			max: count,
		}),
		ranking: z.array(
			z.object({
				storeId: z.uuid(),
				name: z.string(),
				impressions: count,
				newContacts: count,
				activeOffers: count,
			}),
		),
		insights: z.array(insightSchema).max(4),
		alerts: z.object({
			storesWithoutOffers: count,
			inactiveKiosks: count,
		}),
	})
	.meta({ id: "DashboardOverview" });

/** The overview is plain JSON already (dates are `YYYY-MM-DD` strings). */
export function toDashboardResponse(
	overview: DashboardOverview,
): z.infer<typeof dashboardOverviewSchema> {
	return overview;
}
