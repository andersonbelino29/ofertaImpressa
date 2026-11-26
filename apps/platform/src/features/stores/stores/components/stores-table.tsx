"use client";

import { Button } from "@offer-hub/ui/components/button";
import { type ColumnDef, DataTable } from "@offer-hub/ui/components/data-table";
import { SortableHeader } from "@offer-hub/ui/components/data-table-helpers";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { FacetedFilter } from "@offer-hub/ui/components/faceted-filter";
import { RowActions } from "@offer-hub/ui/components/row-actions";
import type { UseQueryResult } from "@tanstack/react-query";
import { Store as StoreIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useCallback, useMemo } from "react";
import { useDebouncedSearch } from "@/features/shell/list/use-debounced-search";
import type { ListState } from "@/features/shell/list/use-list-state";
import { Link } from "@/i18n/navigation";
import { EntityAvatar } from "../../shared/components/entity-avatar";
import { StatusBadge } from "../../shared/components/status-badge";
import { addressLine, cityState } from "../../shared/model/br-format";
import { nextStatus } from "../../shared/model/labels";
import { type Page, RECORD_STATUSES } from "../../shared/model/types";
import {
	type StoreListParams,
	statusesOf,
	storeEditHref,
	storeHref,
} from "../model/filters";
import type { Store } from "../model/types";

export function StoresTable({
	list,
	result,
	canUpdate,
	canDelete,
	onToggleStatus,
	onDelete,
	toolbarTrailing,
	emptyAction,
}: {
	list: ListState<StoreListParams>;
	result: UseQueryResult<Page<Store>>;
	canUpdate: boolean;
	canDelete: boolean;
	onToggleStatus: (store: Store) => void;
	onDelete: (store: Store) => void;
	toolbarTrailing?: ReactNode;
	emptyAction?: ReactNode;
}) {
	const t = useTranslations("Stores.list");
	const actions = useTranslations("Stores.actions");
	const statusT = useTranslations("Stores.status");
	const shared = useTranslations("Common");
	const { params, setFilters } = list;
	const commitSearch = useCallback(
		(search: string) => setFilters({ search }),
		[setFilters],
	);
	const [search, setSearch] = useDebouncedSearch(params.search, commitSearch);
	const rows = result.data?.items ?? [];
	const statuses = statusesOf(params.status);

	const columns = useMemo<ColumnDef<Store>[]>(
		() => [
			{
				id: "name",
				accessorKey: "name",
				header: ({ column }) => (
					<SortableHeader column={column}>{t("columns.store")}</SortableHeader>
				),
				cell: ({ row }) => {
					const store = row.original;
					const address = addressLine(store);
					return (
						<Link
							href={storeHref(store.id)}
							className="-mx-2 -my-1 flex min-w-52 items-center gap-3 rounded-md px-2 py-1 transition-colors hover:bg-muted"
						>
							<EntityAvatar
								name={store.name}
								logoUrl={store.logoUrl}
								color={store.primaryColor}
							/>
							<span className="flex min-w-0 flex-col">
								<span className="truncate font-semibold">{store.name}</span>
								<span className="truncate text-muted-foreground text-xs">
									{address ?? t("noAddress")}
								</span>
							</span>
						</Link>
					);
				},
			},
			{
				id: "company",
				enableSorting: false,
				header: () => t("columns.company"),
				cell: ({ row }) => (
					<span className="block max-w-48 truncate">
						{row.original.companyName ?? "—"}
					</span>
				),
			},
			{
				id: "city",
				accessorKey: "city",
				header: ({ column }) => (
					<SortableHeader column={column}>{t("columns.city")}</SortableHeader>
				),
				cell: ({ row }) => (
					<span className="whitespace-nowrap">
						{cityState(row.original) ?? "—"}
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
					const store = row.original;
					return (
						<RowActions
							label={actions("more", { name: store.name })}
							actions={[
								{
									label: actions("view"),
									link: (
										<Link href={storeHref(store.id)}>{actions("view")}</Link>
									),
								},
								{
									label: actions("edit"),
									hidden: !canUpdate,
									link: (
										<Link href={storeEditHref(store.id)}>
											{actions("edit")}
										</Link>
									),
								},
								{
									label:
										nextStatus(store.status) === "active"
											? actions("activate")
											: actions("inactivate"),
									hidden: !canUpdate,
									onSelect: () => onToggleStatus(store),
								},
								{
									label: actions("delete"),
									destructive: true,
									hidden: !canDelete,
									onSelect: () => onDelete(store),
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
			icon={<StoreIcon />}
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
			icon={<StoreIcon />}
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
			getRowId={(store) => store.id}
			columnLabels={{
				name: t("columns.store"),
				company: t("columns.company"),
				city: t("columns.city"),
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
			toolbarTrailing={toolbarTrailing}
		/>
	);
}
