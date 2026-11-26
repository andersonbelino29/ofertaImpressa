"use client";

import { Button } from "@offer-hub/ui/components/button";
import { type ColumnDef, DataTable } from "@offer-hub/ui/components/data-table";
import { SortableHeader } from "@offer-hub/ui/components/data-table-helpers";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { cn } from "@offer-hub/ui/lib/utils";
import type { UseQueryResult } from "@tanstack/react-query";
import { UserMinus, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useCallback, useMemo } from "react";
import { useDebouncedSearch } from "@/features/shell/list/use-debounced-search";
import type { ListState } from "@/features/shell/list/use-list-state";
import { Link } from "@/i18n/navigation";
import { contactHref } from "../../contacts/model/contact-filters";
import { formatWhatsapp } from "../../contacts/model/format";
import { STATUS_BADGE_CLASS, STATUS_DOT } from "../../contacts/model/labels";
import type { Contact, Page } from "../../contacts/model/types";
import type { ListListParams } from "../model/list-filters";

export function MembersTable({
	list,
	result,
	canUpdate,
	onRemove,
	removingId,
	emptyAction,
}: {
	list: ListState<ListListParams>;
	result: UseQueryResult<Page<Contact>>;
	canUpdate: boolean;
	onRemove: (contact: Contact) => void;
	removingId?: string | null;
	emptyAction?: ReactNode;
}) {
	const t = useTranslations("Contacts.lists.detail");
	const columnsT = useTranslations("Contacts.table.columns");
	const sources = useTranslations("Contacts.sources");
	const statuses = useTranslations("Contacts.status");
	const shared = useTranslations("Common");
	const { params, setFilters } = list;
	const commitSearch = useCallback(
		(search: string) => setFilters({ search }),
		[setFilters],
	);
	const [search, setSearch] = useDebouncedSearch(params.search, commitSearch);

	const columns = useMemo<ColumnDef<Contact>[]>(
		() => [
			{
				id: "name",
				accessorKey: "name",
				header: ({ column }) => (
					<SortableHeader column={column}>{columnsT("name")}</SortableHeader>
				),
				cell: ({ row }) => (
					<Link
						href={contactHref(row.original.id)}
						className="font-semibold hover:text-primary hover:underline"
					>
						{row.original.name}
					</Link>
				),
			},
			{
				id: "whatsapp",
				enableSorting: false,
				header: () => columnsT("whatsapp"),
				cell: ({ row }) => (
					<span className="whitespace-nowrap tabular-nums">
						{formatWhatsapp(row.original.whatsapp)}
					</span>
				),
			},
			{
				id: "source",
				enableSorting: false,
				header: () => columnsT("source"),
				cell: ({ row }) => (
					<span className="text-muted-foreground">
						{sources(row.original.source)}
					</span>
				),
			},
			{
				id: "status",
				enableSorting: false,
				header: () => columnsT("status"),
				cell: ({ row }) => (
					<span
						className={cn(
							"inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 font-medium text-xs",
							STATUS_BADGE_CLASS[row.original.status],
						)}
					>
						<span
							className={cn(
								"size-1.5 rounded-full",
								STATUS_DOT[row.original.status],
							)}
						/>
						{statuses(row.original.status)}
					</span>
				),
			},
			{
				id: "actions",
				enableSorting: false,
				enableHiding: false,
				header: () => <span className="sr-only">{columnsT("actions")}</span>,
				cell: ({ row }) =>
					canUpdate ? (
						<div className="text-end">
							<Button
								variant="ghost"
								size="sm"
								className="text-destructive hover:text-destructive"
								disabled={removingId === row.original.id}
								aria-label={t("removeLabel", { name: row.original.name })}
								onClick={() => onRemove(row.original)}
							>
								<UserMinus data-icon="inline-start" />
								{t("remove")}
							</Button>
						</div>
					) : null,
			},
		],
		[columnsT, sources, statuses, t, canUpdate, onRemove, removingId],
	);

	return (
		<DataTable
			className="min-w-0"
			data={result.data?.items ?? []}
			columns={columns}
			getRowId={(contact) => contact.id}
			header={<h2 className="font-heading text-lg">{t("members")}</h2>}
			columnLabels={{
				name: columnsT("name"),
				whatsapp: columnsT("whatsapp"),
				source: columnsT("source"),
				status: columnsT("status"),
			}}
			empty={
				<EmptyState
					icon={<UsersRound />}
					title={params.search ? t("emptyFiltered") : t("empty")}
					actions={params.search ? undefined : emptyAction}
				/>
			}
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
				placeholder: t("searchMembers"),
				className: "h-8 w-full min-w-0 ps-8 sm:w-64",
			}}
		/>
	);
}
