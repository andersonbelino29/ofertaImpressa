import { isIsoDate } from "@offer-hub/kernel";
import { z } from "zod";
import { PERIOD_ERROR } from "../period";
import { DASHBOARD_ORIGINS } from "./dashboard";

const day = z
	.string()
	.refine(isIsoDate, { error: PERIOD_ERROR })
	.describe("Brasília calendar date (`YYYY-MM-DD`)");

/**
 * Filters of the Dashboard, Lojas and Totens indicators. Without dates the
 * period is the last 7 days (Dashboard) or 30 days (Lojas/Totens).
 */
export const indicatorsQuerySchema = z
	.object({
		from: day.optional(),
		to: day.optional(),
		storeId: z.uuid().optional().describe("One store; omit for all stores"),
		origin: z
			.enum(DASHBOARD_ORIGINS)
			.default("all")
			.describe(
				"`all`, `station` (Totens físicos) or `simulation` (Simulações)",
			),
	})
	.meta({ id: "IndicatorsQuery" });

export type IndicatorsQuery = z.input<typeof indicatorsQuerySchema>;

export const engagementTodayQuerySchema = z
	.object({ storeId: z.uuid().optional() })
	.meta({ id: "EngagementTodayQuery" });
