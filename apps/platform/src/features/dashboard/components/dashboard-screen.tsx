"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { cn } from "@offer-hub/ui/lib/utils";
import { AlertTriangle, Download, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { useMemo, useState } from "react";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useDashboard, useExportDashboard } from "../api/hooks";
import {
	ALL,
	type DashboardParams,
	dashboardParsers,
	dashboardQueryOf,
} from "../model/filters";
import { formatClock, formatDayMonth } from "../model/format";
import { brasiliaToday, periodForDay, rangeFor } from "../model/period";
import { BehaviorCard } from "./behavior-card";
import { CustomRange, DashboardToolbar } from "./dashboard-toolbar";
import { DetailsDialog } from "./details-dialog";
import { EvolutionChart } from "./evolution-chart";
import { FlowCard } from "./flow-card";
import { FlowDialog } from "./flow-dialog";
import { FunnelCard } from "./funnel-card";
import { HeatmapCard } from "./heatmap-card";
import { HoursChart } from "./hours-chart";
import { InsightsCard } from "./insights-card";
import { KpiGrid } from "./kpi-grid";
import { RankingCard } from "./ranking-card";
import { SectionCard } from "./section-card";

function DashboardSkeleton({ label }: { label: string }) {
	return (
		<div className="flex flex-col gap-4" role="status" aria-label={label}>
			<Skeleton className="h-36 rounded-xl" />
			<div className="grid @5xl/main:grid-cols-4 @xl/main:grid-cols-2 gap-4">
				{["a", "b", "c", "d", "e", "f", "g", "h"].map((key) => (
					<Skeleton key={key} className="h-40 rounded-xl" />
				))}
			</div>
			<div className="grid @5xl/main:grid-cols-3 gap-4">
				<Skeleton className="@5xl/main:col-span-2 h-72 rounded-xl" />
				<Skeleton className="h-72 rounded-xl" />
			</div>
			<span className="sr-only">{label}</span>
		</div>
	);
}

/** Dashboard Executivo: filters in the URL, refreshed every 30 s. */
export function DashboardScreen({ now }: { now?: Date }) {
	const t = useTranslations("Dashboard");
	const { me, can } = usePermissions();
	const [params, setParams] = useQueryStates(dashboardParsers, {
		history: "replace",
	});
	const today = useMemo(() => brasiliaToday(now ?? new Date()), [now]);
	const query = dashboardQueryOf(params as DashboardParams, today);
	const dashboard = useDashboard(query);
	const stores = useStoreOptions();
	const exporter = useExportDashboard();
	const showError = useApiErrorToast();
	const [flowOpen, setFlowOpen] = useState(false);
	const [details, setDetails] = useState<"days" | "stores" | null>(null);

	if (me && !can("report:read")) return <ForbiddenState />;

	const data = dashboard.data;
	const storeId = params.store === ALL ? null : params.store;
	const storeName =
		storeId === null
			? t("flow.allStores")
			: (stores.data?.find((s) => s.id === storeId)?.name ?? "—");
	const custom = rangeFor(params.period, today, {
		from: params.from ?? undefined,
		to: params.to ?? undefined,
	});

	const change = (patch: Partial<DashboardParams>) => {
		const next = { ...patch };
		if (patch.period === "custom" && params.period !== "custom") {
			const current = rangeFor(params.period, today);
			next.from = current.from;
			next.to = current.to;
		} else if (patch.period && patch.period !== "custom") {
			next.from = null;
			next.to = null;
		}
		void setParams(next);
	};

	const exportCsv = () => {
		if (query) exporter.mutate(query, { onError: showError });
	};

	const status = dashboard.isFetching
		? t("status.loading")
		: dashboard.isError
			? t("status.offline")
			: t("status.updated", { time: formatClock(dashboard.dataUpdatedAt) });

	return (
		<div className="flex min-w-0 flex-col gap-5">
			<PageHeader
				title={t("title")}
				description={t("description")}
				actions={
					<DashboardToolbar
						params={params as DashboardParams}
						onChange={change}
						alerts={data?.alerts ?? null}
					/>
				}
			/>

			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
				<span className="inline-flex items-center gap-2 text-muted-foreground">
					<span
						aria-hidden
						className={cn(
							"size-2 rounded-full",
							dashboard.isError
								? "bg-chart-4"
								: dashboard.isFetching
									? "animate-pulse bg-primary"
									: "bg-primary",
						)}
					/>
					<span role="status">{status}</span>
				</span>
				<div className="flex flex-wrap items-center gap-2">
					{query ? (
						<span className="text-muted-foreground">
							{t("status.range", {
								from: formatDayMonth(query.from),
								to: formatDayMonth(query.to),
							})}
						</span>
					) : null}
					<Button
						variant="ghost"
						size="sm"
						onClick={() => void dashboard.refetch()}
						disabled={!query}
					>
						<RefreshCw className={cn(dashboard.isFetching && "animate-spin")} />
						{t("toolbar.refresh")}
					</Button>
					<Button
						variant="ghost"
						size="sm"
						onClick={exportCsv}
						disabled={!data || dashboard.isError || exporter.isPending}
					>
						<Download />
						{t("toolbar.export")}
					</Button>
				</div>
			</div>

			{params.period === "custom" ? (
				<CustomRange
					from={custom.from}
					to={custom.to}
					invalid={query === null}
					onChange={(patch) => void setParams(patch)}
				/>
			) : null}

			{dashboard.isError && data ? (
				<div
					role="alert"
					className="flex flex-wrap items-center gap-3 rounded-xl bg-destructive/8 px-4 py-3 text-sm ring-1 ring-destructive/20"
				>
					<AlertTriangle className="size-4 text-destructive" />
					<span className="flex-1">
						<strong className="font-semibold">{t("loadError.title")}</strong>{" "}
						{dashboard.error?.message || t("loadError.fallback")}
					</span>
					<Button
						size="sm"
						variant="outline"
						onClick={() => void dashboard.refetch()}
					>
						{t("loadError.retry")}
					</Button>
				</div>
			) : null}

			{!data ? (
				dashboard.isError ? (
					<ScreenError
						error={dashboard.error}
						onRetry={() => void dashboard.refetch()}
					/>
				) : query ? (
					<DashboardSkeleton label={t("loading")} />
				) : null
			) : (
				<>
					<FlowCard
						coupons={data.flowToday.coupons}
						today={today}
						storeName={storeName}
						canInsert={can("storeFlow:update")}
						disabled={(stores.data?.length ?? 0) === 0}
						onInsert={() => setFlowOpen(true)}
					/>
					<KpiGrid kpis={data.kpis} />
					<div className="grid min-w-0 @6xl/main:grid-cols-12 grid-cols-1 gap-4">
						<SectionCard
							className="@6xl/main:col-span-5"
							title={t("evolution.title")}
							action={
								<Button
									variant="link"
									size="sm"
									className="h-auto p-0"
									onClick={() => setDetails("days")}
								>
									{t("evolution.details")}
								</Button>
							}
						>
							<EvolutionChart
								daily={data.daily}
								labels={{
									impressions: t("evolution.impressions"),
									newContacts: t("evolution.newContacts"),
								}}
								emptyText={t("evolution.empty")}
							/>
						</SectionCard>
						<div className="@6xl/main:col-span-4">
							<FunnelCard funnel={data.funnel} />
						</div>
						<div className="@6xl/main:col-span-3">
							<RankingCard
								ranking={data.ranking}
								selectedStoreId={storeId}
								onSelect={(id) => void setParams({ store: id })}
								onSeeAll={() => setDetails("stores")}
							/>
						</div>
						<div className="@6xl/main:col-span-5">
							<HoursChart hours={data.hours} />
						</div>
						<div className="@6xl/main:col-span-4">
							<HeatmapCard rows={data.heatmap.rows} max={data.heatmap.max} />
						</div>
						<div className="@6xl/main:col-span-3 flex flex-col gap-4">
							<BehaviorCard behavior={data.behavior} />
						</div>
						<div className="@6xl/main:col-span-12">
							<InsightsCard insights={data.insights} />
						</div>
					</div>
					<DetailsDialog
						open={details !== null}
						onOpenChange={(open) => !open && setDetails(null)}
						overview={data}
						storeName={storeName}
						tab={details ?? "days"}
						onTabChange={setDetails}
						onExport={exportCsv}
						exporting={exporter.isPending}
					/>
				</>
			)}

			<FlowDialog
				open={flowOpen}
				onOpenChange={setFlowOpen}
				defaultStoreId={storeId ?? stores.data?.[0]?.id ?? ""}
				today={today}
				onSaved={(flow) =>
					void setParams({
						store: flow.storeId,
						...periodForDay(flow.day, today),
					})
				}
			/>
		</div>
	);
}
