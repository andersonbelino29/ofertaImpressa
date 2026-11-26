import type { ImportedPromotion } from "./types";

/** A promotion identified in the ERP report, with its review state. */
export type ReportEntry = ImportedPromotion & {
	key: string;
	selected: boolean;
};

export function reportEntries(
	promotions: readonly ImportedPromotion[],
): ReportEntry[] {
	return promotions.map((promotion, index) => ({
		...promotion,
		key: `report-${index}`,
		selected: true,
	}));
}

export const identifiedMessage = (count: number) =>
	`${count} promoção(ões) identificada(s) no relatório. Confira antes de publicar.`;

export const publishedBatchMessage = (promotions: number, stores: number) =>
	`${promotions} promoção(ões) publicada(s) em ${stores} loja(s) com sucesso.`;
