import { parseAsString, parseAsStringLiteral } from "nuqs";
import {
	DEFAULT_PRESET,
	isValidRange,
	PERIOD_PRESETS,
	type PeriodPreset,
	rangeFor,
} from "./period";
import {
	DASHBOARD_ORIGINS,
	type DashboardOrigin,
	type DashboardQuery,
} from "./types";

export const ALL = "all";

/** `?period=7d&from=&to=&store=all&origin=all` (shareable link). */
export const dashboardParsers = {
	period: parseAsStringLiteral(PERIOD_PRESETS).withDefault(DEFAULT_PRESET),
	from: parseAsString,
	to: parseAsString,
	store: parseAsString.withDefault(ALL),
	origin: parseAsStringLiteral(DASHBOARD_ORIGINS).withDefault("all"),
};

export type DashboardParams = {
	period: PeriodPreset;
	from: string | null;
	to: string | null;
	store: string;
	origin: DashboardOrigin;
};

export const ORIGIN_LABELS: Record<DashboardOrigin, string> = {
	all: "Todas as origens",
	station: "Totens físicos",
	simulation: "Simulações",
};

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
	today: "Hoje",
	yesterday: "Ontem",
	"7d": "Últimos 7 dias",
	"30d": "Últimos 30 dias",
	custom: "Personalizado",
};

/** The API query of the URL state, or `null` when the custom range is invalid. */
export function dashboardQueryOf(
	params: DashboardParams,
	today: string,
): DashboardQuery | null {
	const range = rangeFor(params.period, today, {
		from: params.from ?? undefined,
		to: params.to ?? undefined,
	});
	if (!isValidRange(range)) return null;
	return {
		from: range.from,
		to: range.to,
		storeId: params.store === ALL ? undefined : params.store,
		origin: params.origin,
	};
}
