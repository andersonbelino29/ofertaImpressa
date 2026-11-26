"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { cn } from "@offer-hub/ui/lib/utils";
import { AlertTriangle, MonitorSmartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
	formatDateTime,
	formatInt,
	formatOptionalPercent,
} from "@/features/dashboard/model/format";
import { brasiliaToday } from "@/features/dashboard/model/period";
import { ScreenError } from "@/features/shell/states/screen-state";
import { useKiosksPerformance } from "../api/hooks";
import {
	defaultPerformanceFilters,
	performanceQueryOf,
} from "../model/filters";
import type { KioskPerformanceRow } from "../model/types";
import {
	BarList,
	Panel,
	PerformanceFilters,
	StatCards,
} from "./performance-parts";

function KioskRow({ kiosk }: { kiosk: KioskPerformanceRow }) {
	const t = useTranslations("Dashboard.kiosksPerformance");
	const active = kiosk.status === "active";
	return (
		<li className="flex items-start gap-3 rounded-lg p-3 ring-1 ring-foreground/8">
			<span
				className={cn(
					"flex h-14 w-10 shrink-0 items-center justify-center rounded-md",
					active
						? "bg-primary/10 text-primary"
						: "bg-muted text-muted-foreground",
				)}
			>
				<MonitorSmartphone className="size-5" />
			</span>
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<div className="flex flex-wrap items-center gap-2">
					<h3 className="truncate font-medium text-sm">{kiosk.name}</h3>
					<Badge variant={active ? "secondary" : "outline"}>
						{active
							? t("active")
							: kiosk.status === "pending_activation"
								? t("pending")
								: t("inactive")}
					</Badge>
				</div>
				<span className="text-muted-foreground text-xs">{kiosk.storeName}</span>
				<span className="text-muted-foreground text-xs">
					{t("lastSeen", {
						value: kiosk.lastSeenAt
							? formatDateTime(kiosk.lastSeenAt)
							: t("noRecord"),
					})}
				</span>
				<span className="text-xs">
					{t("rowStats", {
						impressions: formatInt(kiosk.impressions),
						contacts: formatInt(kiosk.newContacts),
					})}
				</span>
			</div>
		</li>
	);
}

/**
 * Totens: indicators per device with its own filters (Loja, De, Até — last
 * 30 days by default —, Origem). Embedded by the Totens page.
 */
export function KiosksPerformance({ now }: { now?: Date } = {}) {
	const t = useTranslations("Dashboard");
	const k = useTranslations("Dashboard.kiosksPerformance");
	const today = useMemo(() => brasiliaToday(now ?? new Date()), [now]);
	const [filters, setFilters] = useState(() =>
		defaultPerformanceFilters(today),
	);
	const query = performanceQueryOf(filters);
	const performance = useKiosksPerformance(query);
	const data = performance.data;

	return (
		<div className="flex min-w-0 flex-col gap-5">
			<PerformanceFilters
				value={filters}
				onChange={(patch) =>
					setFilters((current) => ({ ...current, ...patch }))
				}
				invalid={query === null}
				fetching={performance.isFetching}
			/>
			{!data ? (
				performance.isError ? (
					<ScreenError
						error={performance.error}
						onRetry={() => void performance.refetch()}
					/>
				) : (
					<div className="grid @5xl/main:grid-cols-5 @xl/main:grid-cols-2 gap-4">
						{["a", "b", "c", "d", "e"].map((key) => (
							<Skeleton key={key} className="h-28 rounded-xl" />
						))}
					</div>
				)
			) : (
				<>
					<StatCards
						items={[
							{
								label: k("installed"),
								value: formatInt(data.totals.kiosks),
								note: k("installedNote"),
								tone: "green",
							},
							{
								label: t("performance.impressions"),
								value: formatInt(data.totals.impressions),
								note: t("performance.impressionsNote"),
								tone: "blue",
							},
							{
								label: t("performance.newContacts"),
								value: formatInt(data.totals.newContacts),
								note: t("performance.newContactsNote"),
								tone: "green",
							},
							{
								label: t("performance.conversion"),
								value: formatOptionalPercent(data.totals.conversionRate),
								note: t("performance.conversionNote"),
								tone: "amber",
							},
							{
								label: k("enabled"),
								value: `${formatInt(data.totals.active)}/${formatInt(data.totals.kiosks)}`,
								note: k("enabledNote"),
								tone: "purple",
							},
						]}
					/>
					<div className="grid min-w-0 @5xl/main:grid-cols-2 gap-4">
						<Panel
							title={k("myKiosks")}
							badge={k("devices", { count: data.kiosks.length })}
						>
							<p className="text-muted-foreground text-xs">
								{k("autoRefresh")}
							</p>
							{data.kiosks.length === 0 ? (
								<p className="text-muted-foreground text-sm">{k("empty")}</p>
							) : (
								<ul className="flex flex-col gap-2">
									{data.kiosks.map((kiosk) => (
										<KioskRow key={kiosk.kioskId} kiosk={kiosk} />
									))}
								</ul>
							)}
						</Panel>
						<div className="flex min-w-0 flex-col gap-4">
							<Panel title={k("impressionsByKiosk")}>
								<BarList
									color="var(--chart-1)"
									emptyText={t("performance.noRecords")}
									items={data.kiosks
										.filter((kiosk) => kiosk.impressions > 0)
										.map((kiosk) => ({
											key: kiosk.kioskId,
											label: kiosk.name,
											value: kiosk.impressions,
										}))}
								/>
							</Panel>
							<Panel title={k("contactsByKiosk")}>
								<BarList
									color="var(--chart-2)"
									emptyText={t("performance.noRecords")}
									items={data.kiosks
										.filter((kiosk) => kiosk.newContacts > 0)
										.map((kiosk) => ({
											key: kiosk.kioskId,
											label: kiosk.name,
											value: kiosk.newContacts,
										}))}
								/>
							</Panel>
							{data.unattributedImpressions > 0 ? (
								<p className="rounded-lg bg-muted/60 px-3 py-2 text-muted-foreground text-xs">
									{k("unattributed", {
										count: formatInt(data.unattributedImpressions),
									})}
								</p>
							) : null}
						</div>
					</div>
					<div className="grid min-w-0 @5xl/main:grid-cols-2 gap-4">
						<Panel title={k("recent")}>
							{data.recent.length === 0 ? (
								<p className="text-muted-foreground text-sm">
									{k("recentEmpty")}
								</p>
							) : (
								<ul className="flex flex-col gap-3">
									{data.recent.map((activity) => (
										<li key={activity.journeyId} className="flex gap-3">
											<span
												aria-hidden
												className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
											/>
											<div className="flex min-w-0 flex-col">
												<span className="font-medium text-sm">
													{activity.origin === "simulation"
														? k("recentSimulation")
														: k("recentStation")}
												</span>
												<span className="truncate text-muted-foreground text-xs">
													{[
														activity.storeName,
														activity.kioskName,
														formatDateTime(activity.requestedAt),
													]
														.filter(Boolean)
														.join(" · ")}
												</span>
											</div>
										</li>
									))}
								</ul>
							)}
						</Panel>
						<Panel title={k("attention")}>
							<p className="flex items-center gap-2 font-medium text-sm">
								<AlertTriangle
									className={cn(
										"size-4",
										data.totals.inactive > 0
											? "text-chart-4"
											: "text-muted-foreground",
									)}
								/>
								{k("inactiveCount", { count: data.totals.inactive })}
							</p>
							<p className="text-muted-foreground text-xs">
								{k("attentionNote")}
							</p>
						</Panel>
					</div>
				</>
			)}
		</div>
	);
}
