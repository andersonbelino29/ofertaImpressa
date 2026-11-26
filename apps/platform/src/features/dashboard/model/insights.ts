import { formatHour, formatInt } from "./format";
import type { Insight } from "./types";

export type InsightTone = "amber" | "blue" | "purple" | "green";
export type InsightIcon = "tag" | "kiosk" | "clock" | "trend";

export type InsightView = {
	key: string;
	title: string;
	body: string;
	href: string;
	tone: InsightTone;
	icon: InsightIcon;
};

/** Text, link and tone of a recommended action ("Top insights"). */
export function insightView(insight: Insight): InsightView {
	switch (insight.kind) {
		case "store_without_offers":
			return {
				key: `offers-${insight.storeId}`,
				title: `${insight.name} está sem oferta vigente`,
				body: "Publique uma promoção para manter o Totem abastecido.",
				href: "/promotions",
				tone: "amber",
				icon: "tag",
			};
		case "inactive_kiosk":
			return {
				key: `kiosk-${insight.kioskId}`,
				title: `${insight.name} está inativo`,
				body: "Confira a habilitação nas configurações da loja.",
				href: "/kiosks",
				tone: "blue",
				icon: "kiosk",
			};
		case "peak_hour":
			return {
				key: "peak",
				title: `Maior movimento às ${formatHour(insight.hour)}`,
				body: `${formatInt(insight.impressions)} solicitações de impressão no período selecionado.`,
				href: "#horarios",
				tone: "purple",
				icon: "clock",
			};
		default:
			return {
				key: `leader-${insight.storeId}`,
				title: `${insight.name} lidera as impressões`,
				body: `${formatInt(insight.impressions)} impressões e ${formatInt(insight.newContacts)} novos contatos.`,
				href: "#lojas",
				tone: "green",
				icon: "trend",
			};
	}
}

/** Heatmap cell opacity: `0.18 + 0.82 · n/max` (0 → empty cell). */
export function heatIntensity(count: number, max: number): number {
	if (count <= 0 || max <= 0) return 0;
	return 0.18 + 0.82 * (count / max);
}

/**
 * Hours on the chart: 06h–21h, widened when there is activity outside.
 */
export function visibleHours<T extends { hour: number; impressions: number }>(
	hours: T[],
): T[] {
	const active = hours.filter((h) => h.impressions > 0).map((h) => h.hour);
	const first = Math.min(6, ...active);
	const last = Math.max(21, ...active);
	return hours.filter((h) => h.hour >= first && h.hour <= last);
}
