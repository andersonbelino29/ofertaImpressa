"use client";

import { categoryLabel, renderReceipt } from "@offer-hub/promotions";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { todayInBrazil } from "../model/format";
import type { PromotionItem } from "../model/types";

/** The thermal receipt (80 mm) of these items, rendered by the same HTML the Totem prints. */
export function ReceiptPreview({ items }: { items: PromotionItem[] }) {
	const t = useTranslations("Promotions.detail");
	const html = useMemo(
		() =>
			renderReceipt(
				items.map((item) => ({
					description: item.description,
					category: categoryLabel(item.category),
					priceCents: item.priceCents,
					unit: item.unit,
				})),
				{ paperWidth: 80, date: todayInBrazil() },
			),
		[items],
	);
	return (
		<section className="flex min-w-0 flex-col gap-3 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
			<div>
				<h2 className="font-heading text-lg tracking-tight">
					{t("receiptTitle")}
				</h2>
				<p className="text-muted-foreground text-xs">{t("receiptHint")}</p>
			</div>
			<div className="flex justify-center overflow-x-auto rounded-lg bg-muted/60 p-4">
				<iframe
					title={t("receiptTitle")}
					srcDoc={html}
					sandbox=""
					className="h-[34rem] w-[80mm] max-w-none shrink-0 rounded-sm bg-white shadow-md"
				/>
			</div>
		</section>
	);
}
