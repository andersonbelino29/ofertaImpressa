"use client";

import { Button } from "@offer-hub/ui/components/button";
import { cn } from "@offer-hub/ui/lib/utils";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatInt, share } from "../model/format";
import type { StoreRanking } from "../model/types";
import { SectionCard } from "./section-card";

/** Top 5 stores by impressions; a click filters the dashboard by the store. */
export function RankingCard({
	ranking,
	selectedStoreId,
	onSelect,
	onSeeAll,
}: {
	ranking: StoreRanking[];
	selectedStoreId: string | null;
	onSelect: (storeId: string) => void;
	onSeeAll: () => void;
}) {
	const t = useTranslations("Dashboard.ranking");
	const top = ranking.slice(0, 5);
	const leader = top[0]?.impressions ?? 0;
	return (
		<SectionCard
			id="lojas"
			title={t("title")}
			action={
				ranking.length > 0 ? (
					<Button
						variant="link"
						size="sm"
						className="h-auto p-0"
						onClick={onSeeAll}
					>
						{t("seeAll")}
					</Button>
				) : null
			}
		>
			{top.length === 0 ? (
				<div className="flex flex-col items-start gap-1 py-2">
					<p className="font-medium text-sm">{t("emptyTitle")}</p>
					<p className="text-muted-foreground text-sm">{t("emptyText")}</p>
					<Link
						href="/stores"
						className="mt-1 font-medium text-primary text-sm hover:underline"
					>
						{t("emptyAction")}
					</Link>
				</div>
			) : (
				<ol className="flex flex-col gap-1">
					{top.map((store, index) => (
						<li key={store.storeId}>
							<button
								type="button"
								title={t("filter", { name: store.name })}
								aria-pressed={selectedStoreId === store.storeId}
								onClick={() => onSelect(store.storeId)}
								className={cn(
									"grid w-full grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/70",
									selectedStoreId === store.storeId && "bg-secondary",
								)}
							>
								<span className="flex size-5 items-center justify-center rounded-md bg-muted font-medium text-[11px] text-muted-foreground tabular-nums">
									{index + 1}
								</span>
								<span className="flex min-w-0 flex-col gap-1">
									<span className="truncate font-medium text-sm">
										{store.name}
									</span>
									<span className="h-1.5 rounded-full bg-muted">
										<span
											className="block h-full rounded-full bg-chart-1 transition-[width] duration-500"
											style={{
												width: `${leader === 0 ? 0 : share(store.impressions, leader)}%`,
											}}
										/>
									</span>
								</span>
								<span className="font-semibold text-sm tabular-nums">
									{formatInt(store.impressions)}
								</span>
							</button>
						</li>
					))}
				</ol>
			)}
		</SectionCard>
	);
}
