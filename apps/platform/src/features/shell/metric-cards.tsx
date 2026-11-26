"use client";

import { Progress } from "@offer-hub/ui/components/progress";
import type { LucideIcon } from "lucide-react";

export type MetricTone =
	| "primary"
	| "destructive"
	| "chart-2"
	| "chart-3"
	| "chart-4";

export type MetricCard = {
	label: string;
	value: string;
	unit?: string;
	prefix?: string;
	delta: string;
	meta: string;
	bar: number;
	icon: LucideIcon;
	tone: MetricTone;
	deltaIcon?: LucideIcon;
	valueClass?: string;
	unitClass?: string;
	deltaClass?: string;
};

const TONE: Record<MetricTone, { well: string; bar: string }> = {
	primary: { well: "bg-primary/10 text-primary", bar: "bg-primary" },
	destructive: {
		well: "bg-destructive/10 text-destructive",
		bar: "bg-destructive",
	},
	"chart-2": { well: "bg-chart-2/15 text-chart-2", bar: "bg-chart-2" },
	"chart-3": { well: "bg-chart-3/15 text-chart-3", bar: "bg-chart-3" },
	"chart-4": { well: "bg-chart-4/15 text-chart-4", bar: "bg-chart-4" },
};

export function share(count: number, total: number) {
	if (total === 0) return 0;
	return Math.round((count / total) * 100);
}

export function MetricCards({ items }: { items: MetricCard[] }) {
	return (
		<div className="grid min-w-0 @6xl/main:grid-cols-4 @xl/main:grid-cols-2 gap-4">
			{items.map((card) => {
				const tone = TONE[card.tone];
				const DeltaIcon = card.deltaIcon;
				const Icon = card.icon;
				return (
					<div
						key={card.label}
						className="flex min-w-0 flex-col justify-between rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-5"
					>
						<div className="flex items-center justify-between">
							<span className="font-normal text-muted-foreground text-xs">
								{card.label}
							</span>
							<span
								className={`flex size-8 items-center justify-center rounded-lg ${tone.well}`}
							>
								<Icon className="size-4" />
							</span>
						</div>
						<div className="mt-4">
							<div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
								{card.prefix ? (
									<span className="font-semibold text-muted-foreground text-sm">
										{card.prefix}
									</span>
								) : null}
								<span
									className={`font-heading text-3xl tracking-tight ${card.valueClass ?? ""}`}
								>
									{card.value}
								</span>
								{card.unit ? (
									<span
										className={`font-semibold text-xs ${card.unitClass ?? "text-muted-foreground"}`}
									>
										{card.unit}
									</span>
								) : null}
							</div>
							<div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
								<span
									className={`inline-flex items-center gap-1 font-semibold ${card.deltaClass ?? "text-chart-2"}`}
								>
									{DeltaIcon ? <DeltaIcon className="size-3.5" /> : null}
									{card.delta}
								</span>
								<span className="text-muted-foreground">•</span>
								<span className="text-muted-foreground">{card.meta}</span>
							</div>
						</div>
						<Progress
							value={card.bar}
							className="mt-3 h-1.5 bg-muted"
							indicatorColor={tone.bar}
						/>
					</div>
				);
			})}
		</div>
	);
}
