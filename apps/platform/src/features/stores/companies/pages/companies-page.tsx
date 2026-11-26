"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Building2, CircleCheck, Plus, PowerOff, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { useListState } from "@/features/shell/list/use-list-state";
import { ListScreen } from "@/features/shell/list-screen";
import { type MetricCard, share } from "@/features/shell/metric-cards";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { Link } from "@/i18n/navigation";
import type { StatusSummary } from "../../shared/model/types";
import { useStoresSummary } from "../../stores/api/hooks";
import { useCompanies, useCompaniesSummary } from "../api/hooks";
import { CompaniesTable } from "../components/companies-table";
import { useCompanyActions } from "../components/use-company-actions";
import {
	COMPANY_SORT_DEFAULT,
	type CompanyListParams,
	companyListParams,
	companyListQuery,
} from "../model/filters";

function metricsOf(
	companies: StatusSummary | undefined,
	stores: StatusSummary | undefined,
	t: ReturnType<typeof useTranslations<"Companies.list.metrics">>,
): MetricCard[] {
	const c = companies ?? { active: 0, inactive: 0, total: 0 };
	const value = (n: number | undefined) =>
		n === undefined ? "—" : n.toLocaleString("pt-BR");
	return [
		{
			label: t("total"),
			value: value(companies?.total),
			delta: t("totalMeta"),
			meta: t("share", { share: c.total > 0 ? 100 : 0 }),
			bar: c.total > 0 ? 100 : 0,
			icon: Building2,
			tone: "primary",
		},
		{
			label: t("active"),
			value: value(companies?.active),
			delta: t("activeMeta"),
			meta: t("share", { share: share(c.active, c.total) }),
			bar: share(c.active, c.total),
			icon: CircleCheck,
			tone: "chart-2",
		},
		{
			label: t("inactive"),
			value: value(companies?.inactive),
			delta: t("inactiveMeta"),
			meta: t("share", { share: share(c.inactive, c.total) }),
			bar: share(c.inactive, c.total),
			icon: PowerOff,
			tone: "destructive",
			deltaClass: "text-muted-foreground",
		},
		{
			label: t("stores"),
			value: value(stores?.total),
			delta: t("storesMeta", { active: stores?.active ?? 0 }),
			meta: t("storesHint"),
			bar: share(stores?.active ?? 0, stores?.total ?? 0),
			icon: Store,
			tone: "chart-3",
		},
	];
}

/** `/companies`: Empresas (razão social, CNPJ, contatos) of the organization. */
export function CompaniesPage() {
	const t = useTranslations("Companies.list");
	const metricsT = useTranslations("Companies.list.metrics");
	const access = usePermissions();
	const list = useListState<CompanyListParams>(
		companyListParams,
		COMPANY_SORT_DEFAULT,
	);
	const companies = useCompanies(companyListQuery(list.params));
	const summary = useCompaniesSummary();
	const stores = useStoresSummary();
	const actions = useCompanyActions();

	if (!access.isLoading && !access.can("company:read"))
		return <ForbiddenState />;

	const newButton = access.can("company:create") ? (
		<Button asChild>
			<Link href="/companies/new">
				<Plus data-icon="inline-start" />
				{t("new")}
			</Link>
		</Button>
	) : null;

	return (
		<ListScreen
			title={t("title")}
			description={t("description")}
			actions={newButton}
			metrics={metricsOf(summary.data, stores.data, metricsT)}
		>
			{companies.error && !companies.data ? (
				<ScreenError
					error={companies.error}
					onRetry={() => void companies.refetch()}
				/>
			) : (
				<CompaniesTable
					list={list}
					result={companies}
					canUpdate={access.can("company:update")}
					canDelete={access.can("company:delete")}
					onToggleStatus={(company) => void actions.toggleStatus(company)}
					onDelete={actions.askDelete}
					emptyAction={newButton}
				/>
			)}
			{actions.dialog}
		</ListScreen>
	);
}
