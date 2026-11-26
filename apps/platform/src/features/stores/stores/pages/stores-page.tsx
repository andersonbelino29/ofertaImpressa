"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	Building2,
	Download,
	Layers,
	Plus,
	PowerOff,
	Store,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { StoresPerformance } from "@/features/analytics/components/stores-performance";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { useListState } from "@/features/shell/list/use-list-state";
import { ListScreen } from "@/features/shell/list-screen";
import { type MetricCard, share } from "@/features/shell/metric-cards";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { Link } from "@/i18n/navigation";
import { saveFile } from "@/lib/api/save-file";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useCompaniesSummary } from "../../companies/api/hooks";
import type { StatusSummary } from "../../shared/model/types";
import { useStores, useStoresSummary } from "../api/hooks";
import { storesApi } from "../api/stores-api";
import { StoresTable } from "../components/stores-table";
import { useStoreActions } from "../components/use-store-actions";
import {
	STORE_SORT_DEFAULT,
	type StoreListParams,
	storeExportQuery,
	storeListParams,
	storeListQuery,
} from "../model/filters";

function metricsOf(
	stores: StatusSummary | undefined,
	companies: StatusSummary | undefined,
	t: ReturnType<typeof useTranslations<"Stores.list.metrics">>,
): MetricCard[] {
	const s = stores ?? { active: 0, inactive: 0, total: 0 };
	const value = (n: number | undefined) =>
		n === undefined ? "—" : n.toLocaleString("pt-BR");
	return [
		{
			label: t("active"),
			value: value(stores?.active),
			delta: t("activeMeta"),
			meta: t("share", { share: share(s.active, s.total) }),
			bar: share(s.active, s.total),
			icon: Store,
			tone: "primary",
		},
		{
			label: t("inactive"),
			value: value(stores?.inactive),
			delta: t("inactiveMeta"),
			meta: t("share", { share: share(s.inactive, s.total) }),
			bar: share(s.inactive, s.total),
			icon: PowerOff,
			tone: "destructive",
			deltaClass: "text-muted-foreground",
		},
		{
			label: t("total"),
			value: value(stores?.total),
			delta: t("totalMeta"),
			meta: t("share", { share: s.total > 0 ? 100 : 0 }),
			bar: s.total > 0 ? 100 : 0,
			icon: Layers,
			tone: "chart-2",
		},
		{
			label: t("companies"),
			value: value(companies?.total),
			delta: t("companiesMeta", { active: companies?.active ?? 0 }),
			meta: t("companiesHint"),
			bar: share(companies?.active ?? 0, companies?.total ?? 0),
			icon: Building2,
			tone: "chart-3",
		},
	];
}

/** `/stores`: Lojas — cards by status, table with search/status in the URL. */
export function StoresPage() {
	const t = useTranslations("Stores.list");
	const metricsT = useTranslations("Stores.list.metrics");
	const showError = useApiErrorToast();
	const access = usePermissions();
	const list = useListState<StoreListParams>(
		storeListParams,
		STORE_SORT_DEFAULT,
	);
	const stores = useStores(storeListQuery(list.params));
	const summary = useStoresSummary();
	const companies = useCompaniesSummary();
	const actions = useStoreActions();
	const [exporting, setExporting] = useState(false);

	async function onExport() {
		setExporting(true);
		try {
			const blob = await storesApi.exportCsv(storeExportQuery(list.params));
			saveFile(blob, "lojas.csv");
			toast.success(t("exported"));
		} catch (error) {
			showError(error);
		} finally {
			setExporting(false);
		}
	}

	if (!access.isLoading && !access.can("store:read")) return <ForbiddenState />;

	const canCreate = access.can("store:create");
	const newButton = canCreate ? (
		<Button asChild>
			<Link href="/stores/new">
				<Plus data-icon="inline-start" />
				{t("new")}
			</Link>
		</Button>
	) : null;

	return (
		<ListScreen
			title={t("title")}
			description={t("description")}
			actions={
				<>
					<Button
						variant="outline"
						onClick={() => void onExport()}
						disabled={exporting}
					>
						<Download data-icon="inline-start" />
						{exporting ? t("exporting") : t("export")}
					</Button>
					{newButton}
				</>
			}
			metrics={metricsOf(summary.data, companies.data, metricsT)}
		>
			{stores.error && !stores.data ? (
				<ScreenError
					error={stores.error}
					onRetry={() => void stores.refetch()}
				/>
			) : (
				<StoresTable
					list={list}
					result={stores}
					canUpdate={access.can("store:update")}
					canDelete={access.can("store:delete")}
					onToggleStatus={(store) => void actions.toggleStatus(store)}
					onDelete={actions.askDelete}
					emptyAction={newButton}
				/>
			)}
			{stores.error && !stores.data ? null : <StoresPerformance />}
			{actions.dialog}
		</ListScreen>
	);
}
