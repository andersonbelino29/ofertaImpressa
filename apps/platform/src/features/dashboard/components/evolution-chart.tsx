"use client";

import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
} from "@offer-hub/ui/components/chart";
import {
	Area,
	CartesianGrid,
	ComposedChart,
	Line,
	XAxis,
	YAxis,
} from "recharts";
import { formatDayMonth, formatInt } from "../model/format";
import type { DailyPoint } from "../model/types";
import { LegendDot } from "./section-card";

/**
 * Impressions (area, chart-1) and new contacts (line, chart-2) per day. One
 * y-axis: both are counts of the same period.
 */
export function EvolutionChart({
	daily,
	labels,
	emptyText,
	className,
}: {
	daily: DailyPoint[];
	labels: { impressions: string; newContacts: string };
	emptyText: string;
	className?: string;
}) {
	const config = {
		impressions: { label: labels.impressions, color: "var(--chart-1)" },
		newContacts: { label: labels.newContacts, color: "var(--chart-2)" },
	} satisfies ChartConfig;
	const empty = daily.every((d) => d.impressions === 0 && d.newContacts === 0);
	return (
		<div className="flex min-w-0 flex-col gap-3">
			<div className="flex flex-wrap gap-4">
				<LegendDot color="var(--chart-1)" label={labels.impressions} />
				<LegendDot color="var(--chart-2)" label={labels.newContacts} />
			</div>
			<div className="relative">
				<ChartContainer
					config={config}
					className={className ?? "aspect-auto h-56 w-full"}
				>
					<ComposedChart data={daily} margin={{ left: 0, right: 8, top: 8 }}>
						<defs>
							<linearGradient id="fill-impressions" x1="0" y1="0" x2="0" y2="1">
								<stop
									offset="5%"
									stopColor="var(--color-impressions)"
									stopOpacity={0.28}
								/>
								<stop
									offset="95%"
									stopColor="var(--color-impressions)"
									stopOpacity={0.02}
								/>
							</linearGradient>
						</defs>
						<CartesianGrid vertical={false} strokeDasharray="3 3" />
						<XAxis
							dataKey="day"
							tickLine={false}
							axisLine={false}
							tickMargin={8}
							minTickGap={24}
							tickFormatter={formatDayMonth}
						/>
						<YAxis
							allowDecimals={false}
							tickLine={false}
							axisLine={false}
							width={32}
							tickFormatter={(v: number) => formatInt(v)}
						/>
						<ChartTooltip
							cursor={{ strokeDasharray: "4 4" }}
							content={
								<ChartTooltipContent
									indicator="line"
									labelFormatter={(_, payload) =>
										formatDayMonth(String(payload[0]?.payload?.day ?? ""))
									}
								/>
							}
						/>
						<Area
							dataKey="impressions"
							type="monotone"
							stroke="var(--color-impressions)"
							strokeWidth={2}
							fill="url(#fill-impressions)"
							activeDot={{ r: 4 }}
						/>
						<Line
							dataKey="newContacts"
							type="monotone"
							stroke="var(--color-newContacts)"
							strokeWidth={2}
							dot={false}
							activeDot={{ r: 4 }}
						/>
					</ComposedChart>
				</ChartContainer>
				{empty ? (
					<p className="pointer-events-none absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
						<span className="rounded-md bg-card/80 px-2 py-1">{emptyText}</span>
					</p>
				) : null}
			</div>
		</div>
	);
}
