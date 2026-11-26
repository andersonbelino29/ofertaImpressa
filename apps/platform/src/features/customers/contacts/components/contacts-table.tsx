"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import { Checkbox } from "@offer-hub/ui/components/checkbox";
import { type ColumnDef, DataTable } from "@offer-hub/ui/components/data-table";
import { SortableHeader } from "@offer-hub/ui/components/data-table-helpers";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { RowActions } from "@offer-hub/ui/components/row-actions";
import { cn } from "@offer-hub/ui/lib/utils";
import type { UseQueryResult } from "@tanstack/react-query";
import { UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useCallback, useMemo } from "react";
import { useDebouncedSearch } from "@/features/shell/list/use-debounced-search";
import type { ListState } from "@/features/shell/list/use-list-state";
import { Link } from "@/i18n/navigation";
import {
	CONTACT_SORT_DEFAULT,
	type ContactListParams,
	contactHref,
} from "../model/contact-filters";
import { formatDate, formatWhatsapp } from "../model/format";
import {
	nextContactStatus,
	STATUS_BADGE_CLASS,
	STATUS_DOT,
	visibleTags,
} from "../model/labels";
import type { Contact, Page } from "../model/types";

export function ContactsTable({
	list,
	result,
	selectedIds,
	onSelectedIdsChange,
	activeId,
	onOpen,
	onEdit,
	onDelete,
	onChangeStatus,
	canUpdate,
	canDelete,
	header,
	toolbarTrailing,
	emptyAction,
}: {
	list: ListState<ContactListParams>;
	result: UseQueryResult<Page<Contact>>;
	selectedIds: string[];
	onSelectedIdsChange: (ids: string[]) => void;
	activeId?: string | null;
	onOpen: (contact: Contact) => void;
	onEdit: (contact: Contact) => void;
	onDelete: (contact: Contact) => void;
	onChangeStatus: (contact: Contact) => void;
	canUpdate: boolean;
	canDelete: boolean;
	header?: ReactNode;
	toolbarTrailing?: ReactNode;
	emptyAction?: ReactNode;
}) {
	const t = useTranslations("Contacts.table");
	const sources = useTranslations("Contacts.sources");
	const statuses = useTranslations("Contacts.status");
	const shared = useTranslations("Common");
	const { params, setFilters } = list;
	const commitSearch = useCallback(
		(search: string) => setFilters({ search }),
		[setFilters],
	);
	const [search, setSearch] = useDebouncedSearch(params.search, commitSearch);
	const rows = result.data?.items ?? [];
	const visibleIds = rows.map((row) => row.id);
	const allSelected =
		visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
	const someSelected = visibleIds.some((id) => selectedIds.includes(id));

	const columns = useMemo<ColumnDef<Contact>[]>(
		() => [
			{
				id: "select",
				enableSorting: false,
				enableHiding: false,
				header: () => (
					<Checkbox
						aria-label={t("selectAll")}
						checked={
							allSelected ? true : someSelected ? "indeterminate" : false
						}
						onCheckedChange={(checked) =>
							onSelectedIdsChange(
								checked
									? [...new Set([...selectedIds, ...visibleIds])]
									: selectedIds.filter((id) => !visibleIds.includes(id)),
							)
						}
					/>
				),
				cell: ({ row }) => {
					const id = row.original.id;
					return (
						<Checkbox
							aria-label={t("selectRow", { name: row.original.name })}
							checked={selectedIds.includes(id)}
							onCheckedChange={(checked) =>
								onSelectedIdsChange(
									checked
										? [...selectedIds, id]
										: selectedIds.filter((value) => value !== id),
								)
							}
						/>
					);
				},
			},
			{
				id: "name",
				accessorKey: "name",
				// the date under the name is `createdAt`: the header cycles
				// name ↑ → name ↓ → newest first
				header: () => (
					<SortableHeader
						column={{
							getIsSorted: () =>
								params.sort.startsWith("name:")
									? (params.sort.split(":")[1] as "asc" | "desc")
									: false,
							toggleSorting: () =>
								setFilters({
									sort:
										params.sort === "name:asc"
											? "name:desc"
											: params.sort === "name:desc"
												? CONTACT_SORT_DEFAULT
												: "name:asc",
								}),
						}}
					>
						{t("columns.name")}
					</SortableHeader>
				),
				cell: ({ row }) => {
					const contact = row.original;
					const active = activeId === contact.id;
					return (
						<button
							type="button"
							onClick={() => onOpen(contact)}
							aria-label={t("open", { name: contact.name })}
							aria-current={active || undefined}
							className={cn(
								"-mx-2 -my-1 flex min-w-40 flex-col items-start rounded-md px-2 py-1 text-start transition-colors hover:bg-muted",
								active && "bg-primary/10 ring-1 ring-primary/20",
							)}
						>
							<span className="font-semibold">{contact.name}</span>
							<span className="flex items-center gap-1.5 text-muted-foreground text-xs">
								{formatDate(contact.createdAt)}
								{contact.isNew ? (
									<Badge className="h-4 px-1.5 text-[0.65rem]">
										{t("newBadge")}
									</Badge>
								) : null}
							</span>
						</button>
					);
				},
			},
			{
				id: "whatsapp",
				enableSorting: false,
				header: () => t("columns.whatsapp"),
				cell: ({ row }) => (
					<span className="whitespace-nowrap tabular-nums">
						{formatWhatsapp(row.original.whatsapp)}
					</span>
				),
			},
			{
				id: "source",
				enableSorting: false,
				header: () => t("columns.source"),
				cell: ({ row }) => (
					<span className="whitespace-nowrap text-muted-foreground">
						{sources(row.original.source)}
					</span>
				),
			},
			{
				id: "status",
				enableSorting: false,
				header: () => t("columns.status"),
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
				id: "tags",
				enableSorting: false,
				header: () => t("columns.tags"),
				cell: ({ row }) => {
					const { shown, hidden } = visibleTags(row.original.tags);
					if (shown.length === 0)
						return <span className="text-muted-foreground">{t("noTags")}</span>;
					return (
						<span className="flex max-w-56 flex-wrap gap-1">
							{shown.map((tag) => (
								<Badge
									key={tag}
									variant="secondary"
									className="max-w-28 truncate"
								>
									{tag}
								</Badge>
							))}
							{hidden > 0 ? (
								<Badge variant="outline">
									{t("moreTags", { count: hidden })}
								</Badge>
							) : null}
						</span>
					);
				},
			},
			{
				id: "actions",
				enableSorting: false,
				enableHiding: false,
				header: () => <span className="sr-only">{t("columns.actions")}</span>,
				cell: ({ row }) => {
					const contact = row.original;
					return (
						<RowActions
							label={t("more")}
							actions={[
								{
									label: t("view"),
									link: <Link href={contactHref(contact.id)}>{t("view")}</Link>,
								},
								{
									label: t("edit"),
									hidden: !canUpdate,
									onSelect: () => onEdit(contact),
								},
								{
									label:
										nextContactStatus(contact.status) === "active"
											? t("activate")
											: t("inactivate"),
									hidden: !canUpdate,
									onSelect: () => onChangeStatus(contact),
								},
								{
									label: t("delete"),
									destructive: true,
									hidden: !canDelete,
									onSelect: () => onDelete(contact),
								},
							]}
						/>
					);
				},
			},
		],
		[
			t,
			sources,
			statuses,
			allSelected,
			someSelected,
			selectedIds,
			visibleIds,
			onSelectedIdsChange,
			activeId,
			params.sort,
			setFilters,
			onOpen,
			onEdit,
			onDelete,
			onChangeStatus,
			canUpdate,
			canDelete,
		],
	);

	const filtered = params.search !== "" || params.tab !== "all";
	const empty = filtered ? (
		<EmptyState
			icon={<UsersRound />}
			title={t("empty.filtered")}
			actions={
				params.search ? (
					<Button variant="outline" onClick={() => setFilters({ search: "" })}>
						{t("empty.clear")}
					</Button>
				) : undefined
			}
		/>
	) : (
		<EmptyState
			icon={<UsersRound />}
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
			getRowId={(contact) => contact.id}
			columnLabels={{
				name: t("columns.name"),
				whatsapp: t("columns.whatsapp"),
				source: t("columns.source"),
				status: t("columns.status"),
				tags: t("columns.tags"),
			}}
			header={header}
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
				className: "h-8 w-full min-w-0 ps-8 sm:w-56",
			}}
			toolbarTrailing={toolbarTrailing}
		/>
	);
}
