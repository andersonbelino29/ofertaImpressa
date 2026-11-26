"use client";

import { useTranslations } from "next-intl";
import { formatInt, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "../model/format";
import { heatIntensity } from "../model/insights";
import type { HeatmapRow } from "../model/types";
import { SectionCard } from "./section-card";

const cellColor = (intensity: number) =>
	intensity === 0
		? undefined
		: `color-mix(in oklab, var(--chart-1) ${Math.round(intensity * 100)}%, transparent)`;

const LEGEND = [0.18, 0.38, 0.58, 0.78, 1];

/** Store × weekday grid (top 6 stores), intensity relative to the busiest cell. */
export function HeatmapCard({
	rows,
	max,
}: {
	rows: HeatmapRow[];
	max: number;
}) {
	const t = useTranslations("Dashboard.heatmap");
	return (
		<SectionCard title={t("title")} info={t("info")}>
			{rows.length === 0 ? (
				<p className="py-6 text-center text-muted-foreground text-sm">
					{t("empty")}
				</p>
			) : (
				<div className="-mx-1 overflow-x-auto px-1">
					<table className="w-full min-w-[26rem] border-separate border-spacing-1 text-xs">
						<thead>
							<tr>
								<th className="w-28" />
								{WEEKDAYS_SHORT.map((day) => (
									<th
										key={day}
										scope="col"
										className="font-medium text-muted-foreground"
									>
										{day}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{rows.map((row) => (
								<tr key={row.storeId}>
									<th
										scope="row"
										className="max-w-28 truncate pr-2 text-left font-normal text-muted-foreground"
									>
										{row.name}
									</th>
									{row.weekdays.map((count, weekday) => {
										const label = t("cell", {
											store: row.name,
											weekday: WEEKDAYS_LONG[weekday] ?? "",
											count: formatInt(count),
										});
										return (
											<td
												key={WEEKDAYS_SHORT[weekday]}
												title={label}
												aria-label={label}
												className="h-9 rounded-md bg-muted/70 text-center font-medium text-[11px] text-foreground/80 tabular-nums"
												style={{
													background: cellColor(heatIntensity(count, max)),
												}}
											>
												{count > 0 ? formatInt(count) : ""}
											</td>
										);
									})}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
			<div className="flex items-center justify-center gap-1.5 text-muted-foreground text-xs">
				<span>{t("low")}</span>
				{LEGEND.map((step) => (
					<span
						key={step}
						aria-hidden
						className="size-3 rounded-sm"
						style={{ background: cellColor(step) }}
					/>
				))}
				<span>{t("high")}</span>
			</div>
		</SectionCard>
	);
}
