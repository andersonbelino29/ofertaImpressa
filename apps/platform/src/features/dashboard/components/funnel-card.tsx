"use client";

import { useTranslations } from "next-intl";
import { formatInt, formatPercent, share } from "../model/format";
import type { Funnel } from "../model/types";
import { SectionCard } from "./section-card";

const STEPS = [
	{ key: "impressions", color: "var(--chart-1)" },
	{ key: "answered", color: "color-mix(in oklab, var(--chart-1) 78%, white)" },
	{ key: "accepted", color: "color-mix(in oklab, var(--chart-1) 55%, white)" },
	{ key: "newContacts", color: "var(--chart-5)" },
] as const;

/**
 * Impressões → Responderam → Aceitaram cadastro → Novos contatos. Each bar is
 * centered and sized by its share of impressions (a readable funnel even when
 * every step is zero).
 */
export function FunnelCard({ funnel }: { funnel: Funnel }) {
	const t = useTranslations("Dashboard.funnel");
	return (
		<SectionCard title={t("title")}>
			<ol className="flex flex-col gap-2.5">
				{STEPS.map((step, index) => {
					const value = funnel[step.key];
					const pct = share(value, funnel.impressions);
					const width =
						funnel.impressions === 0 ? 100 - index * 18 : Math.max(pct, 6);
					return (
						<li
							key={step.key}
							className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
						>
							<div className="flex min-w-0 flex-col gap-1">
								<div className="flex items-baseline gap-2">
									<span className="font-heading font-semibold text-lg tabular-nums">
										{formatInt(value)}
									</span>
									<span className="truncate text-muted-foreground text-xs">
										{t(step.key)}
									</span>
								</div>
								<div className="flex h-3 justify-center rounded-full bg-muted/60">
									<div
										className="h-full rounded-full transition-[width] duration-500"
										style={{
											width: `${Math.min(width, 100)}%`,
											background: step.color,
										}}
									/>
								</div>
							</div>
							<span className="w-14 text-right font-medium text-muted-foreground text-xs tabular-nums">
								{formatPercent(pct)}
							</span>
						</li>
					);
				})}
			</ol>
			<p className="text-muted-foreground text-xs leading-relaxed">
				{t("footnote", { count: formatInt(funnel.registered) })}
			</p>
		</SectionCard>
	);
}
