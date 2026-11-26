"use client";

import { categoryLabel, groupByCategory } from "@offer-hub/promotions";
import { useTranslations } from "next-intl";
import { formatBrl } from "../model/format";
import type { PromotionItem } from "../model/types";

/** Read-only items, grouped by category in order of first appearance. */
export function ItemsByCategory({ items }: { items: PromotionItem[] }) {
	const t = useTranslations("Promotions.detail");
	const groups = groupByCategory(
		items.map((item) => ({ ...item, category: categoryLabel(item.category) })),
	);
	return (
		<section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
			<h2 className="font-heading text-lg tracking-tight">{t("itemsTitle")}</h2>
			{groups.map((group) => (
				<div key={group.category} className="min-w-0">
					<h3 className="mb-2 flex items-center gap-2 font-semibold text-primary text-xs uppercase tracking-wide">
						{group.category}
						<span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-[0.7rem]">
							{group.items.length}
						</span>
					</h3>
					<ul className="divide-y rounded-lg ring-1 ring-foreground/10">
						{group.items.map((item) => (
							<li
								key={item.position}
								className="flex min-w-0 items-center justify-between gap-3 px-3 py-2 text-sm"
							>
								<div className="min-w-0">
									<p className="truncate font-medium">{item.description}</p>
									{item.originalDescription || item.sku ? (
										<p className="truncate font-mono text-muted-foreground text-xs">
											{item.sku ? `${t("sku")} ${item.sku} · ` : ""}
											{item.originalDescription}
										</p>
									) : null}
								</div>
								<span className="shrink-0 font-semibold tabular-nums">
									{formatBrl(item.priceCents)}
									<span className="text-muted-foreground text-xs">
										/{item.unit.toLowerCase()}
									</span>
								</span>
							</li>
						))}
					</ul>
				</div>
			))}
		</section>
	);
}
