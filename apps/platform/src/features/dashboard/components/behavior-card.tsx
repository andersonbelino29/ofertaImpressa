"use client";

import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
} from "@offer-hub/ui/components/chart";
import { useTranslations } from "next-intl";
import { Cell, Pie, PieChart } from "recharts";
import { formatInt, formatPercent, share } from "../model/format";
import type { Behavior } from "../model/types";
import { SectionCard } from "./section-card";

const SLICES = [
	{ key: "accepted", color: "var(--chart-1)" },
	{ key: "registered", color: "var(--chart-5)" },
	{ key: "declined", color: "var(--muted-foreground)" },
	{ key: "unanswered", color: "var(--muted)" },
] as const;

/** Donut of the answers (yes, registered, no, no answer) over impressions. */
export function BehaviorCard({ behavior }: { behavior: Behavior }) {
	const t = useTranslations("Dashboard.behavior");
	const total =
		behavior.accepted +
		behavior.registered +
		behavior.declined +
		behavior.unanswered;
	const config = Object.fromEntries(
		SLICES.map((s) => [s.key, { label: t(s.key), color: s.color }]),
	) satisfies ChartConfig;
	const data = SLICES.map((s) => ({
		key: s.key,
		value: behavior[s.key],
		fill: s.color,
	}));
	return (
		<SectionCard title={t("title")} info={t("info")}>
			<div className="flex @md/main:flex-row flex-col items-center gap-4 sm:flex-row">
				<div className="relative size-32 shrink-0">
					<ChartContainer config={config} className="aspect-square size-32">
						<PieChart>
							<ChartTooltip
								content={<ChartTooltipContent nameKey="key" hideLabel />}
							/>
							<Pie
								data={total === 0 ? [{ key: "empty", value: 1 }] : data}
								dataKey="value"
								nameKey="key"
								innerRadius={44}
								outerRadius={62}
								paddingAngle={total === 0 ? 0 : 2}
								stroke="var(--card)"
								strokeWidth={2}
							>
								{total === 0 ? (
									<Cell fill="var(--muted)" />
								) : (
									data.map((d) => <Cell key={d.key} fill={d.fill} />)
								)}
							</Pie>
						</PieChart>
					</ChartContainer>
					<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
						<span className="font-heading font-semibold text-xl tabular-nums">
							{formatInt(behavior.answered)}
						</span>
						<span className="text-[11px] text-muted-foreground">
							{t("answers")}
						</span>
					</div>
				</div>
				<ul className="flex w-full min-w-0 flex-col gap-2">
					{SLICES.map((s) => (
						<li
							key={s.key}
							className="flex items-center justify-between gap-2 text-sm"
						>
							<span className="flex min-w-0 items-center gap-2">
								<span
									aria-hidden
									className="size-2.5 shrink-0 rounded-full ring-1 ring-foreground/10"
									style={{ background: s.color }}
								/>
								<span className="truncate text-muted-foreground">
									{t(s.key)}
								</span>
							</span>
							<span className="font-medium tabular-nums">
								{formatPercent(share(behavior[s.key], total))}
							</span>
						</li>
					))}
				</ul>
			</div>
		</SectionCard>
	);
}
