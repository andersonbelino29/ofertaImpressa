"use client";

import { Button } from "@offer-hub/ui/components/button";
import { type ColumnDef, DataTable } from "@offer-hub/ui/components/data-table";
import { SortableHeader } from "@offer-hub/ui/components/data-table-helpers";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { FacetedFilter } from "@offer-hub/ui/components/faceted-filter";
import { RowActions } from "@offer-hub/ui/components/row-actions";
import type { UseQueryResult } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useCallback, useMemo } from "react";
import { useDebouncedSearch } from "@/features/shell/list/use-debounced-search";
import type { ListState } from "@/features/shell/list/use-list-state";
import { Link } from "@/i18n/navigation";
import { EntityAvatar } from "../../shared/components/entity-avatar";
import { StatusBadge } from "../../shared/components/status-badge";
import { displayCnpj, displayPhone } from "../../shared/model/br-format";
import { nextStatus } from "../../shared/model/labels";
import { type Page, RECORD_STATUSES } from "../../shared/model/types";
import { statusesOf } from "../../stores/model/filters";
import {
	type CompanyListParams,
	companyEditHref,
	companyHref,
} from "../model/filters";
import type { Company } from "../model/types";

export function CompaniesTable({
	list,
	result,
	canUpdate,
	canDelete,
	onToggleStatus,
	onDelete,
	emptyAction,
}: {
	list: ListState<CompanyListParams>;
	result: UseQueryResult<Page<Company>>;
	canUpdate: boolean;
	canDelete: boolean;
	onToggleStatus: (company: Company) => void;
	onDelete: (company: Company) => void;
	emptyAction?: ReactNode;
}) {
	const t = useTranslations("Companies.list");
	const actions = useTranslations("Companies.actions");
	const statusT = useTranslations("Companies.status");
	const shared = useTranslations("Common");
	const { params, setFilters } = list;
	const commitSearch = useCallback(
		(search: string) => setFilters({ search }),
		[setFilters],
	);
	const [search, setSearch] = useDebouncedSearch(params.search, commitSearch);
	const rows = result.data?.items ?? [];
	const statuses = statusesOf(params.status);

	const columns = useMemo<ColumnDef<Company>[]>(
		() => [
			{
				id: "tradeName",
				accessorKey: "tradeName",
				header: ({ column }) => (
					<SortableHeader column={column}>
						{t("columns.tradeName")}
					</SortableHeader>
				),
				cell: ({ row }) => {
					const company = row.original;
					return (
						<Link
							href={companyHref(company.id)}
							className="-mx-2 -my-1 flex min-w-44 items-center gap-3 rounded-md px-2 py-1 transition-colors hover:bg-muted"
						>
							<EntityAvatar name={company.tradeName} />
							<span className="truncate font-semibold">
								{company.tradeName}
							</span>
						</Link>
					);
				},
			},
			{
				id: "legalName",
				accessorKey: "legalName",
				header: ({ column }) => (
					<SortableHeader column={column}>
						{t("columns.legalName")}
					</SortableHeader>
				),
				cell: ({ row }) => (
					<span className="block max-w-56 truncate">
						{row.original.legalName}
					</span>
				),
			},
			{
				id: "cnpj",
				enableSorting: false,
				header: () => t("columns.cnpj"),
				cell: ({ row }) => (
					<span className="whitespace-nowrap tabular-nums">
						{displayCnpj(row.original.cnpj)}
					</span>
				),
			},
			{
				id: "email",
				enableSorting: false,
				header: () => t("columns.email"),
				cell: ({ row }) => (
					<span className="block max-w-56 truncate">{row.original.email}</span>
				),
			},
			{
				id: "whatsapp",
				enableSorting: false,
				header: () => t("columns.whatsapp"),
				cell: ({ row }) => (
					<span className="whitespace-nowrap tabular-nums">
						{displayPhone(row.original.whatsapp)}
					</span>
				),
			},
			{
				id: "storeCount",
				enableSorting: false,
				header: () => t("columns.stores"),
				cell: ({ row }) => (
					<span className="tabular-nums">
						{t("storeCount", { count: row.original.storeCount })}
					</span>
				),
			},
			{
				id: "status",
				enableSorting: false,
				header: () => t("columns.status"),
				cell: ({ row }) => (
					<StatusBadge
						status={row.original.status}
						label={statusT(row.original.status)}
					/>
				),
			},
			{
				id: "actions",
				enableSorting: false,
				enableHiding: false,
				header: () => <span className="sr-only">{t("columns.actions")}</span>,
				cell: ({ row }) => {
					const company = row.original;
					return (
						<RowActions
							label={actions("more", { name: company.tradeName })}
							actions={[
								{
									label: actions("view"),
									link: (
										<Link href={companyHref(company.id)}>
											{actions("view")}
										</Link>
									),
								},
								{
									label: actions("edit"),
									hidden: !canUpdate,
									link: (
										<Link href={companyEditHref(company.id)}>
											{actions("edit")}
										</Link>
									),
								},
								{
									label:
										nextStatus(company.status) === "active"
											? actions("activate")
											: actions("inactivate"),
									hidden: !canUpdate,
									onSelect: () => onToggleStatus(company),
								},
								{
									label: actions("delete"),
									destructive: true,
									hidden: !canDelete,
									onSelect: () => onDelete(company),
								},
							]}
						/>
					);
				},
			},
		],
		[t, actions, statusT, canUpdate, canDelete, onToggleStatus, onDelete],
	);

	const filtered = params.search !== "" || statuses.length > 0;
	const empty = filtered ? (
		<EmptyState
			icon={<Building2 />}
			title={t("empty.filtered")}
			actions={
				<Button
					variant="outline"
					onClick={() => {
						setSearch("");
						setFilters({ search: "", status: "" });
					}}
				>
					{t("empty.clear")}
				</Button>
			}
		/>
	) : (
		<EmptyState
			icon={<Building2 />}
			title={t("empty.title")}
			description={t("empty.description")}
			actions={emptyAction}
		/>
	);

	return (
		<DataTable
			className="min-w-0"
			data={rows}
			columns={columns}
			getRowId={(company) => company.id}
			columnLabels={{
				tradeName: t("columns.tradeName"),
				legalName: t("columns.legalName"),
				cnpj: t("columns.cnpj"),
				email: t("columns.email"),
				whatsapp: t("columns.whatsapp"),
				storeCount: t("columns.stores"),
				status: t("columns.status"),
			}}
			empty={empty}
			labels={{
				columns: shared("grid.columns"),
				rowsPerPage: shared("grid.rowsPerPage"),
				of: shared("grid.of"),
				previousPage: shared("grid.previousPage"),
				nextPage: shared("grid.nextPage"),
			}}
			server={{
				sorting: list.sorting,
				onSortingChange: list.setSorting,
				pageSize: params.size,
				onPageSizeChange: list.setPageSize,
				hasPreviousPage: list.hasPreviousPage,
				hasNextPage: Boolean(result.data?.nextCursor),
				onPreviousPage: list.previous,
				onNextPage: () => {
					if (result.data?.nextCursor) list.next(result.data.nextCursor);
				},
				pageLabel: shared("grid.page", { page: list.page }),
				loading: result.isPending,
				fetching: result.isFetching && !result.isPending,
			}}
			search={{
				value: search,
				onValueChange: setSearch,
				placeholder: t("search"),
				className: "h-8 w-full min-w-0 ps-8 sm:w-64",
			}}
			filters={
				<FacetedFilter
					title={t("filters.status")}
					allLabel={t("filters.allStatuses")}
					options={RECORD_STATUSES.map((status) => ({
						value: status,
						label: statusT(status),
					}))}
					values={statuses}
					onValuesChange={(values) => setFilters({ status: values.join(",") })}
				/>
			}
		/>
	);
}
