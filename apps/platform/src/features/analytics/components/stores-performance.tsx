"use client";

import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
} from "@offer-hub/ui/components/chart";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@offer-hub/ui/components/table";
import { Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Cell, Pie, PieChart } from "recharts";
import { EvolutionChart } from "@/features/dashboard/components/evolution-chart";
import {
	formatInt,
	formatOptionalPercent,
} from "@/features/dashboard/model/format";
import { brasiliaToday } from "@/features/dashboard/model/period";
import { ScreenError } from "@/features/shell/states/screen-state";
import { Link } from "@/i18n/navigation";
import { useStoresPerformance } from "../api/hooks";
import {
	defaultPerformanceFilters,
	performanceQueryOf,
	storeLocation,
} from "../model/filters";
import type { StorePerformanceRow } from "../model/types";
import {
	BarList,
	Panel,
	PerformanceFilters,
	StatCards,
} from "./performance-parts";

const SERIES = [
	"var(--chart-1)",
	"var(--chart-2)",
	"var(--chart-4)",
	"var(--chart-3)",
	"var(--chart-5)",
];

/** Color of a store on the donut: fixed by its position in the list. */
const colorAt = (index: number) =>
	index < SERIES.length ? (SERIES[index] as string) : "var(--muted-foreground)";

function StoreAvatar({ store }: { store: StorePerformanceRow }) {
	if (store.logoUrl)
		return (
			<span
				role="img"
				aria-label={store.name}
				className="size-9 shrink-0 rounded-lg bg-center bg-contain bg-no-repeat ring-1 ring-foreground/10"
				style={{ backgroundImage: `url(${JSON.stringify(store.logoUrl)})` }}
			/>
		);
	return (
		<span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
			<Store className="size-4" />
		</span>
	);
}

function Distribution({ stores }: { stores: StorePerformanceRow[] }) {
	const t = useTranslations("Dashboard.storesPerformance");
	const total = stores.reduce((sum, s) => sum + s.impressions, 0);
	const config = Object.fromEntries(
		stores.map((s, i) => [s.storeId, { label: s.name, color: colorAt(i) }]),
	) satisfies ChartConfig;
	return (
		<div className="flex flex-col items-center gap-5 sm:flex-row">
			<div className="relative size-40 shrink-0">
				<ChartContainer config={config} className="aspect-square size-40">
					<PieChart>
						<ChartTooltip
							content={<ChartTooltipContent nameKey="storeId" hideLabel />}
						/>
						<Pie
							data={
								total === 0
									? [{ storeId: "empty", impressions: 1 }]
									: stores.filter((s) => s.impressions > 0)
							}
							dataKey="impressions"
							nameKey="storeId"
							innerRadius={54}
							outerRadius={76}
							paddingAngle={total === 0 ? 0 : 2}
							stroke="var(--card)"
							strokeWidth={2}
						>
							{total === 0 ? (
								<Cell fill="var(--muted)" />
							) : (
								stores
									.filter((s) => s.impressions > 0)
									.map((s) => (
										<Cell key={s.storeId} fill={colorAt(stores.indexOf(s))} />
									))
							)}
						</Pie>
					</PieChart>
				</ChartContainer>
				<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
					<span className="font-heading font-semibold text-2xl tabular-nums">
						{formatInt(total)}
					</span>
					<span className="text-muted-foreground text-xs">
						{t("impressionsUnit")}
					</span>
				</div>
			</div>
			<ul className="flex w-full min-w-0 flex-col gap-2">
				{stores.map((s, i) => (
					<li
						key={s.storeId}
						className="flex items-center justify-between gap-2 text-sm"
					>
						<span className="flex min-w-0 items-center gap-2">
							<span
								aria-hidden
								className="size-2.5 shrink-0 rounded-full"
								style={{ background: colorAt(i) }}
							/>
							<span className="truncate">{s.name}</span>
						</span>
						<span className="font-medium text-muted-foreground tabular-nums">
							{formatOptionalPercent(s.share)}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}

/**
 * Lojas: results per store with its own filters (Loja, De, Até — last 30 days
 * by default —, Origem). Embedded by the Lojas page.
 */
export function StoresPerformance({ now }: { now?: Date } = {}) {
	const t = useTranslations("Dashboard");
	const today = useMemo(() => brasiliaToday(now ?? new Date()), [now]);
	const [filters, setFilters] = useState(() =>
		defaultPerformanceFilters(today),
	);
	const query = performanceQueryOf(filters);
	const performance = useStoresPerformance(query);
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
					<div className="grid @5xl/main:grid-cols-4 @xl/main:grid-cols-2 gap-4">
						{["a", "b", "c", "d"].map((key) => (
							<Skeleton key={key} className="h-28 rounded-xl" />
						))}
						<Skeleton className="@5xl/main:col-span-4 @xl/main:col-span-2 h-64 rounded-xl" />
					</div>
				)
			) : (
				<>
					<StatCards
						items={[
							{
								label: t("storesPerformance.stores"),
								value: formatInt(data.totals.stores),
								note: t("storesPerformance.storesNote"),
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
						]}
					/>
					<div className="grid min-w-0 @5xl/main:grid-cols-3 gap-4">
						<Panel
							title={t("storesPerformance.tableTitle")}
							badge={t("storesPerformance.units", {
								count: data.stores.length,
							})}
							className="@5xl/main:col-span-2"
						>
							{data.stores.length === 0 ? (
								<p className="py-6 text-center text-muted-foreground text-sm">
									{t("storesPerformance.empty")}
								</p>
							) : (
								<div className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
									<Table className="min-w-[36rem]">
										<TableHeader>
											<TableRow>
												<TableHead>{t("storesPerformance.store")}</TableHead>
												<TableHead className="text-right">
													{t("performance.impressions")}
												</TableHead>
												<TableHead className="text-right">
													{t("performance.contacts")}
												</TableHead>
												<TableHead className="text-right">
													{t("performance.conversion")}
												</TableHead>
												<TableHead className="text-right">
													{t("storesPerformance.kiosks")}
												</TableHead>
												<TableHead className="text-right">
													{t("storesPerformance.actions")}
												</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{data.stores.map((store) => (
												<TableRow key={store.storeId}>
													<TableCell>
														<div className="flex items-center gap-3">
															<StoreAvatar store={store} />
															<div className="flex min-w-0 flex-col">
																<span className="truncate font-medium">
																	{store.name}
																</span>
																<span className="truncate text-muted-foreground text-xs">
																	{storeLocation(store)}
																</span>
															</div>
														</div>
													</TableCell>
													<TableCell className="text-right tabular-nums">
														{formatInt(store.impressions)}
													</TableCell>
													<TableCell className="text-right tabular-nums">
														{formatInt(store.newContacts)}
													</TableCell>
													<TableCell className="text-right">
														<span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-secondary-foreground text-xs tabular-nums">
															{formatOptionalPercent(store.conversionRate)}
														</span>
													</TableCell>
													<TableCell className="text-right tabular-nums">
														{formatInt(store.activeKiosks)}
													</TableCell>
													<TableCell className="text-right">
														<Link
															href={`/stores/${store.storeId}/edit`}
															className="font-medium text-primary text-sm hover:underline"
														>
															{t("storesPerformance.edit")}
														</Link>
													</TableCell>
												</TableRow>
											))}
										</TableBody>
									</Table>
								</div>
							)}
						</Panel>
						<div className="flex min-w-0 flex-col gap-4">
							<Panel title={t("storesPerformance.impressionsByStore")}>
								<BarList
									color="var(--chart-1)"
									emptyText={t("performance.noRecords")}
									items={data.stores.map((s) => ({
										key: s.storeId,
										label: s.name,
										value: s.impressions,
									}))}
								/>
							</Panel>
							<Panel title={t("storesPerformance.contactsByStore")}>
								<BarList
									color="var(--chart-2)"
									emptyText={t("performance.noRecords")}
									items={data.stores.map((s) => ({
										key: s.storeId,
										label: s.name,
										value: s.newContacts,
									}))}
								/>
							</Panel>
						</div>
					</div>
					<div className="grid min-w-0 @5xl/main:grid-cols-2 gap-4">
						<Panel title={t("performance.evolution")}>
							<EvolutionChart
								daily={data.daily}
								labels={{
									impressions: t("performance.impressions"),
									newContacts: t("performance.contacts"),
								}}
								emptyText={t("evolution.empty")}
							/>
						</Panel>
						<Panel title={t("storesPerformance.distribution")}>
							<Distribution stores={data.stores} />
						</Panel>
					</div>
				</>
			)}
		</div>
	);
}
