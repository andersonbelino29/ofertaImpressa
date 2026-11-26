"use client";

import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
} from "@offer-hub/ui/components/chart";
import { useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { formatHour, formatInt } from "../model/format";
import { visibleHours } from "../model/insights";
import type { HourBucket } from "../model/types";
import { SectionCard } from "./section-card";

/** Print requests per Brasília hour (06h–21h unless there is activity outside). */
export function HoursChart({ hours }: { hours: HourBucket[] }) {
	const t = useTranslations("Dashboard.hours");
	const data = visibleHours(hours);
	const config = {
		impressions: { label: "Impressões", color: "var(--chart-1)" },
	} satisfies ChartConfig;
	return (
		<SectionCard id="horarios" title={t("title")} info={t("info")}>
			<ChartContainer config={config} className="aspect-auto h-52 w-full">
				<BarChart data={data} margin={{ top: 16, left: 4, right: 4 }}>
					<CartesianGrid vertical={false} strokeDasharray="3 3" />
					<XAxis
						dataKey="hour"
						tickLine={false}
						axisLine={false}
						tickMargin={6}
						interval={0}
						tickFormatter={(hour: number) =>
							hour % 3 === 0 ? formatHour(hour) : ""
						}
					/>
					<ChartTooltip
						cursor={{ fill: "var(--muted)", opacity: 0.6 }}
						content={({ active, payload }) => {
							const bucket = payload?.[0]?.payload as HourBucket | undefined;
							if (!active || !bucket) return null;
							return (
								<div className="rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
									{t("tooltip", {
										hour: String(bucket.hour).padStart(2, "0"),
										count: formatInt(bucket.impressions),
									})}
								</div>
							);
						}}
					/>
					<Bar
						dataKey="impressions"
						fill="var(--color-impressions)"
						radius={[4, 4, 0, 0]}
						maxBarSize={28}
						label={{
							position: "top",
							fontSize: 10,
							fill: "var(--muted-foreground)",
							formatter: (value: unknown) =>
								Number(value) > 0 ? formatInt(Number(value)) : "",
						}}
					/>
				</BarChart>
			</ChartContainer>
			<p className="text-muted-foreground text-xs">{t("footnote")}</p>
		</SectionCard>
	);
}
