import {
	PROMOTION_STATUSES,
	type PromotionStatus,
} from "@offer-hub/promotions";

export { PROMOTION_STATUSES };

/** Tab labels (upper case, as in the MVP pills). */
export const TAB_LABELS: Record<PromotionStatus, string> = {
	pending: "PENDENTES",
	active: "ATIVAS",
	scheduled: "PROGRAMADAS",
	inactive: "INATIVAS",
};

export const STATUS_LABELS: Record<PromotionStatus, string> = {
	pending: "Pendente",
	active: "Ativa",
	scheduled: "Programada",
	inactive: "Inativa",
};

export const STATUS_BADGE: Record<
	PromotionStatus,
	"success" | "info" | "secondary" | "warning"
> = {
	pending: "warning",
	active: "success",
	scheduled: "info",
	inactive: "secondary",
};

export function isPromotionStatus(value: string): value is PromotionStatus {
	return (PROMOTION_STATUSES as readonly string[]).includes(value);
}

/** "Baixar planilha modelo" (public file). */
export const TEMPLATE_HREF =
	"/modelos/OfertaHub_MODELO_Importacao_Promocoes.xlsx";
