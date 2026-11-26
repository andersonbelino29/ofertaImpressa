"use client";

import { Button } from "@offer-hub/ui/components/button";
import { type ColumnDef, DataTable } from "@offer-hub/ui/components/data-table";
import { SortableHeader } from "@offer-hub/ui/components/data-table-helpers";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { RowActions } from "@offer-hub/ui/components/row-actions";
import type { UseQueryResult } from "@tanstack/react-query";
import { ListChecks } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useCallback, useMemo } from "react";
import { useDebouncedSearch } from "@/features/shell/list/use-debounced-search";
import type { ListState } from "@/features/shell/list/use-list-state";
import { Link } from "@/i18n/navigation";
import { formatDate } from "../../contacts/model/format";
import type { Page } from "../../contacts/model/types";
import { contactListHref, type ListListParams } from "../model/list-filters";
import type { ContactList } from "../model/types";

export function ListsTable({
	list,
	result,
	onEdit,
	onArchive,
	canUpdate,
	canDelete,
	emptyAction,
}: {
	list: ListState<ListListParams>;
	result: UseQueryResult<Page<ContactList>>;
	onEdit: (list: ContactList) => void;
	onArchive: (list: ContactList) => void;
	canUpdate: boolean;
	canDelete: boolean;
	emptyAction?: ReactNode;
}) {
	const t = useTranslations("Contacts.lists");
	const shared = useTranslations("Common");
	const { params, setFilters } = list;
	const commitSearch = useCallback(
		(search: string) => setFilters({ search }),
		[setFilters],
	);
	const [search, setSearch] = useDebouncedSearch(params.search, commitSearch);

	const columns = useMemo<ColumnDef<ContactList>[]>(
		() => [
			{
				id: "name",
				accessorKey: "name",
				header: ({ column }) => (
					<SortableHeader column={column}>{t("columns.name")}</SortableHeader>
				),
				cell: ({ row }) => (
					<Link
						href={contactListHref(row.original.id)}
						className="group flex min-w-48 flex-col"
					>
						<span className="font-semibold group-hover:text-primary group-hover:underline">
							{row.original.name}
						</span>
						<span className="line-clamp-1 text-muted-foreground text-xs">
							{row.original.description || t("noDescription")}
						</span>
					</Link>
				),
			},
			{
				id: "members",
				enableSorting: false,
				header: () => t("columns.members"),
				cell: ({ row }) => (
					<span className="inline-flex items-center whitespace-nowrap rounded-full bg-primary/10 px-2.5 py-0.5 font-medium text-primary text-xs tabular-nums">
						{t("members", { count: row.original.memberCount })}
					</span>
				),
			},
			{
				id: "createdAt",
				accessorKey: "createdAt",
				header: ({ column }) => (
					<SortableHeader column={column}>
						{t("columns.createdAt")}
					</SortableHeader>
				),
				cell: ({ row }) => (
					<span className="text-muted-foreground">
						{formatDate(row.original.createdAt)}
					</span>
				),
			},
			{
				id: "actions",
				enableSorting: false,
				enableHiding: false,
				header: () => <span className="sr-only">{t("columns.actions")}</span>,
				cell: ({ row }) => (
					<RowActions
						label={t("columns.actions")}
						actions={[
							{
								label: t("open"),
								link: (
									<Link href={contactListHref(row.original.id)}>
										{t("open")}
									</Link>
								),
							},
							{
								label: t("edit.action"),
								hidden: !canUpdate,
								onSelect: () => onEdit(row.original),
							},
							{
								label: t("detail.archive"),
								destructive: true,
								hidden: !canDelete,
								onSelect: () => onArchive(row.original),
							},
						]}
					/>
				),
			},
		],
		[t, canUpdate, canDelete, onEdit, onArchive],
	);

	const empty = params.search ? (
		<EmptyState
			icon={<ListChecks />}
			title={t("empty.filtered")}
			actions={
				<Button variant="outline" onClick={() => setFilters({ search: "" })}>
					{t("empty.clear")}
				</Button>
			}
		/>
	) : (
		<EmptyState
			icon={<ListChecks />}
			title={t("empty.title")}
			description={t("empty.description")}
			actions={emptyAction}
		/>
	);

	return (
		<DataTable
			className="min-w-0"
			data={result.data?.items ?? []}
			columns={columns}
			getRowId={(item) => item.id}
			columnLabels={{
				name: t("columns.name"),
				members: t("columns.members"),
				createdAt: t("columns.createdAt"),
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
		/>
	);
}
