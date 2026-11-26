"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { Input } from "@offer-hub/ui/components/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import {
	BadgeCheck,
	Clock3,
	MonitorSmartphone,
	Palette,
	Play,
	Plus,
	PowerOff,
	Search,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useCallback, useMemo } from "react";
import { KiosksPerformance } from "@/features/analytics/components/kiosks-performance";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { useDebouncedSearch } from "@/features/shell/list/use-debounced-search";
import { ListScreen } from "@/features/shell/list-screen";
import type { MetricCard } from "@/features/shell/metric-cards";
import { ScreenError } from "@/features/shell/states/screen-state";
import { ALL_STORES } from "@/features/shell/stores/store-options";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link } from "@/i18n/navigation";
import { useKioskPages, useKiosksSummary } from "../api/hooks";
import { KioskCard } from "../components/kiosk-card";
import { percent } from "../model/format";
import { KIOSK_STATUSES } from "../model/labels";
import type { KioskStatus, KiosksSummary } from "../model/types";

const ALL = "all";

const filterParsers = {
	search: parseAsString.withDefault(""),
	status: parseAsString.withDefault(ALL),
	store: parseAsString.withDefault(ALL_STORES),
};

function metricsOf(
	summary: KiosksSummary | undefined,
	t: ReturnType<typeof useTranslations<"Kiosks.list.metrics">>,
): MetricCard[] {
	const s = summary ?? {
		total: 0,
		active: 0,
		pendingActivation: 0,
		inactive: 0,
	};
	const share = (n: number) => percent(n, s.total);
	return [
		{
			label: t("total"),
			value: String(s.total),
			delta: t("totalMeta"),
			meta: t("share", { share: 100 }),
			bar: s.total > 0 ? 100 : 0,
			icon: MonitorSmartphone,
			tone: "primary",
		},
		{
			label: t("active"),
			value: `${s.active}/${s.total}`,
			delta: t("activeMeta"),
			meta: t("share", { share: share(s.active) }),
			bar: share(s.active),
			icon: BadgeCheck,
			tone: "chart-2",
		},
		{
			label: t("pending"),
			value: String(s.pendingActivation),
			delta: t("pendingMeta"),
			meta: t("share", { share: share(s.pendingActivation) }),
			bar: share(s.pendingActivation),
			icon: Clock3,
			tone: "chart-3",
			deltaClass: "text-muted-foreground",
		},
		{
			label: t("inactive"),
			value: String(s.inactive),
			delta: t("inactiveMeta"),
			meta: t("share", { share: share(s.inactive) }),
			bar: share(s.inactive),
			icon: PowerOff,
			tone: "destructive",
			deltaClass: "text-muted-foreground",
		},
	];
}

function CardsSkeleton() {
	return (
		<div className="grid @3xl/main:grid-cols-2 @6xl/main:grid-cols-3 gap-4">
			{[0, 1, 2].map((i) => (
				<div
					key={i}
					className="flex gap-4 rounded-xl bg-card p-5 shadow-sm ring-1 ring-foreground/10"
				>
					<Skeleton className="h-32 w-24" />
					<div className="flex flex-1 flex-col gap-2">
						<Skeleton className="h-5 w-2/3" />
						<Skeleton className="h-4 w-1/2" />
						<Skeleton className="h-4 w-1/3" />
					</div>
				</div>
			))}
		</div>
	);
}

/** Totens: cards, devices and the shortcuts to layout and simulation. */
export function KiosksPage() {
	const t = useTranslations("Kiosks.list");
	const metricsT = useTranslations("Kiosks.list.metrics");
	const statusT = useTranslations("Kiosks.status");
	const { can } = usePermissions();
	const [filters, setFilters] = useQueryStates(filterParsers, {
		history: "replace",
	});
	const commitSearch = useCallback(
		(search: string) => void setFilters({ search }),
		[setFilters],
	);
	const [searchText, setSearchText] = useDebouncedSearch(
		filters.search,
		commitSearch,
	);
	const query = useMemo(
		() => ({
			search: filters.search || undefined,
			status: filters.status === ALL ? undefined : [filters.status],
			storeId: filters.store === ALL_STORES ? undefined : [filters.store],
			sort: "name:asc",
		}),
		[filters],
	);
	const summary = useKiosksSummary();
	const pages = useKioskPages(query);
	const stores = useStoreOptions();
	const storeName = (id: string) =>
		stores.data?.find((store) => store.id === id)?.name ?? null;
	const kiosks = pages.data?.pages.flatMap((page) => page.items) ?? [];
	const filtered =
		filters.search !== "" ||
		filters.status !== ALL ||
		filters.store !== ALL_STORES;
	const hasStores = (stores.data?.length ?? 0) > 0;

	const actions = (
		<>
			<Button variant="outline" asChild>
				<Link href="/kiosks/simulate">
					<Play />
					{t("simulate")}
				</Link>
			</Button>
			{can("kiosk:update") ? (
				<Button variant="outline" asChild>
					<Link href="/kiosks/layout">
						<Palette />
						{t("storeLayout")}
					</Link>
				</Button>
			) : null}
			{can("kiosk:create") ? (
				<Button asChild>
					<Link href="/kiosks/new">
						<Plus />
						{t("new")}
					</Link>
				</Button>
			) : null}
		</>
	);

	if (pages.isError && !pages.data) {
		return (
			<ListScreen
				title={t("title")}
				description={t("description")}
				actions={actions}
			>
				<ScreenError error={pages.error} onRetry={() => void pages.refetch()} />
			</ListScreen>
		);
	}

	return (
		<ListScreen
			title={t("title")}
			description={t("description")}
			actions={actions}
			metrics={metricsOf(summary.data, metricsT)}
		>
			<section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
				<div className="flex min-w-0 @3xl/main:flex-row flex-col @3xl/main:items-start @3xl/main:justify-between gap-3">
					<div className="min-w-0">
						<div className="flex flex-wrap items-center gap-2">
							<h2 className="font-heading font-semibold text-lg">
								{t("devices.title")}
							</h2>
							<Badge variant="secondary">
								{t("devices.count", {
									count: summary.data?.total ?? kiosks.length,
								})}
							</Badge>
						</div>
						<p className="mt-1 text-muted-foreground text-xs">
							{t("devices.hint")}
						</p>
					</div>
					<div className="flex min-w-0 flex-wrap gap-2">
						<div className="relative w-full min-w-0 sm:w-56">
							<Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
							<Input
								value={searchText}
								onChange={(event) => setSearchText(event.target.value)}
								placeholder={t("search")}
								aria-label={t("search")}
								className="h-9 pl-8"
							/>
						</div>
						<Select
							value={filters.status}
							onValueChange={(status) => void setFilters({ status })}
						>
							<SelectTrigger
								aria-label={t("allStatuses")}
								className="h-9 w-full sm:w-48"
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value={ALL}>{t("allStatuses")}</SelectItem>
								{KIOSK_STATUSES.map((status: KioskStatus) => (
									<SelectItem key={status} value={status}>
										{statusT(status)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						<StoreSelect
							value={filters.store}
							onChange={(store) => void setFilters({ store })}
						/>
					</div>
				</div>

				{pages.isPending ? (
					<CardsSkeleton />
				) : kiosks.length === 0 ? (
					<EmptyState
						icon={<MonitorSmartphone />}
						title={filtered ? t("empty.filtered") : t("empty.title")}
						description={
							filtered
								? undefined
								: hasStores || stores.isPending
									? t("empty.description")
									: t("noStore")
						}
						actions={
							filtered ? (
								<Button
									variant="outline"
									onClick={() => {
										setSearchText("");
										void setFilters({
											search: "",
											status: ALL,
											store: ALL_STORES,
										});
									}}
								>
									{t("empty.clear")}
								</Button>
							) : can("kiosk:create") && hasStores ? (
								<Button asChild>
									<Link href="/kiosks/new">
										<Plus />
										{t("new")}
									</Link>
								</Button>
							) : undefined
						}
					/>
				) : (
					<div className="grid @3xl/main:grid-cols-2 @6xl/main:grid-cols-3 gap-4">
						{kiosks.map((kiosk) => (
							<KioskCard
								key={kiosk.id}
								kiosk={kiosk}
								storeName={storeName(kiosk.storeId)}
								can={can}
							/>
						))}
					</div>
				)}
				{pages.hasNextPage ? (
					<div className="flex justify-center">
						<Button
							variant="outline"
							onClick={() => void pages.fetchNextPage()}
							disabled={pages.isFetchingNextPage}
						>
							{t("loadMore")}
						</Button>
					</div>
				) : null}
			</section>

			<KiosksPerformance />
		</ListScreen>
	);
}
