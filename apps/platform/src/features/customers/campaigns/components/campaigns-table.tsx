"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import { type ColumnDef, DataTable } from "@offer-hub/ui/components/data-table";
import { SortableHeader } from "@offer-hub/ui/components/data-table-helpers";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { FacetedFilter } from "@offer-hub/ui/components/faceted-filter";
import { RowActions } from "@offer-hub/ui/components/row-actions";
import type { UseQueryResult } from "@tanstack/react-query";
import { Megaphone, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useCallback, useMemo } from "react";
import { useDebouncedSearch } from "@/features/shell/list/use-debounced-search";
import type { ListState } from "@/features/shell/list/use-list-state";
import { Link } from "@/i18n/navigation";
import {
	type CampaignListParams,
	campaignHref,
	editCampaignHref,
} from "../model/filters";
import { formatDateTime } from "../model/format";
import { campaignAbilities } from "../model/labels";
import {
	CAMPAIGN_STATUSES,
	type CampaignStatus,
	type MessageCampaign,
	type Page,
} from "../model/types";
import type { CampaignAction } from "./campaign-action-dialogs";
import { CampaignStatusBadge } from "./status-badge";

const DASH = <span className="text-muted-foreground">—</span>;

export function CampaignsTable({
	list,
	result,
	storeNames,
	listNames,
	canSend,
	canManage,
	onAction,
	emptyAction,
}: {
	list: ListState<CampaignListParams>;
	result: UseQueryResult<Page<MessageCampaign>>;
	storeNames: Map<string, string>;
	listNames: Map<string, string>;
	canSend: boolean;
	canManage: boolean;
	onAction: (action: CampaignAction) => void;
	emptyAction?: ReactNode;
}) {
	const t = useTranslations("MessageCampaigns");
	const shared = useTranslations("Common");
	const { params, setFilters } = list;
	const commitSearch = useCallback(
		(search: string) => setFilters({ search }),
		[setFilters],
	);
	const [search, setSearch] = useDebouncedSearch(params.search, commitSearch);

	const columns = useMemo<ColumnDef<MessageCampaign>[]>(
		() => [
			{
				id: "name",
				accessorKey: "name",
				header: ({ column }) => (
					<SortableHeader column={column}>{t("columns.name")}</SortableHeader>
				),
				cell: ({ row }) => (
					<Link
						href={campaignHref(row.original.id)}
						className="group flex min-w-48 max-w-72 flex-col"
					>
						<span className="flex items-center gap-1.5 font-semibold group-hover:text-primary group-hover:underline">
							<span className="truncate">{row.original.name}</span>
							{row.original.aiGenerated ? (
								<Badge variant="outline" className="gap-1 px-1.5 text-[10px]">
									<Sparkles className="size-3 text-primary" />
									{t("aiBadge")}
								</Badge>
							) : null}
						</span>
						<span className="line-clamp-1 text-muted-foreground text-xs">
							{row.original.body}
						</span>
					</Link>
				),
			},
			{
				id: "store",
				enableSorting: false,
				header: () => t("columns.store"),
				cell: ({ row }) =>
					row.original.storeId ? (
						<span className="whitespace-nowrap">
							{storeNames.get(row.original.storeId) ?? "—"}
						</span>
					) : (
						<span className="whitespace-nowrap text-muted-foreground">
							{t("allStores")}
						</span>
					),
			},
			{
				id: "list",
				enableSorting: false,
				header: () => t("columns.list"),
				cell: ({ row }) =>
					row.original.listId ? (
						<span className="whitespace-nowrap">
							{listNames.get(row.original.listId) ?? t("unknownList")}
						</span>
					) : (
						<span className="whitespace-nowrap text-muted-foreground">
							{t("allContacts")}
						</span>
					),
			},
			{
				id: "status",
				enableSorting: false,
				header: () => t("columns.status"),
				cell: ({ row }) => <CampaignStatusBadge status={row.original.status} />,
			},
			{
				id: "scheduledAt",
				enableSorting: false,
				header: () => t("columns.scheduledAt"),
				cell: ({ row }) =>
					row.original.scheduledAt ? (
						<span className="whitespace-nowrap tabular-nums">
							{formatDateTime(row.original.scheduledAt)}
						</span>
					) : (
						DASH
					),
			},
			{
				id: "sentAt",
				enableSorting: false,
				header: () => t("columns.sentAt"),
				cell: ({ row }) =>
					row.original.sentAt ? (
						<span className="whitespace-nowrap tabular-nums">
							{formatDateTime(row.original.sentAt)}
						</span>
					) : (
						DASH
					),
			},
			{
				id: "recipients",
				enableSorting: false,
				header: () => (
					<span className="block text-right">{t("columns.recipients")}</span>
				),
				cell: ({ row }) => (
					<span className="block text-right font-medium tabular-nums">
						{row.original.status === "sent"
							? row.original.recipientsCount
							: "—"}
					</span>
				),
			},
			{
				id: "actions",
				enableSorting: false,
				enableHiding: false,
				header: () => <span className="sr-only">{t("columns.actions")}</span>,
				cell: ({ row }) => {
					const campaign = row.original;
					const can = campaignAbilities(campaign.status);
					return (
						<RowActions
							label={t("columns.actions")}
							actions={[
								{
									label: t("actions.open"),
									link: (
										<Link href={campaignHref(campaign.id)}>
											{t("actions.open")}
										</Link>
									),
								},
								{
									label: t("actions.edit"),
									hidden: !canSend || !can.edit,
									link: (
										<Link href={editCampaignHref(campaign.id)}>
											{t("actions.edit")}
										</Link>
									),
								},
								{
									label: t("actions.send"),
									hidden: !canSend || !can.send,
									onSelect: () => onAction({ kind: "send", campaign }),
								},
								{
									label:
										campaign.status === "scheduled"
											? t("actions.reschedule")
											: t("actions.schedule"),
									hidden: !canSend || !can.schedule,
									onSelect: () => onAction({ kind: "schedule", campaign }),
								},
								{
									label: t("actions.cancel"),
									destructive: true,
									hidden: !canSend || !can.cancel,
									onSelect: () => onAction({ kind: "cancel", campaign }),
								},
								{
									label: t("actions.delete"),
									destructive: true,
									hidden: !canManage || !can.delete,
									onSelect: () => onAction({ kind: "delete", campaign }),
								},
							]}
						/>
					);
				},
			},
		],
		[t, storeNames, listNames, canSend, canManage, onAction],
	);

	const filtered = params.search !== "" || params.status.length > 0;
	const empty = filtered ? (
		<EmptyState
			icon={<Megaphone />}
			title={t("empty.filtered")}
			actions={
				<Button
					variant="outline"
					onClick={() => setFilters({ search: "", status: [] })}
				>
					{t("empty.clear")}
				</Button>
			}
		/>
	) : (
		<EmptyState
			icon={<Megaphone />}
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
				store: t("columns.store"),
				list: t("columns.list"),
				status: t("columns.status"),
				scheduledAt: t("columns.scheduledAt"),
				sentAt: t("columns.sentAt"),
				recipients: t("columns.recipients"),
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
					options={CAMPAIGN_STATUSES.map((value) => ({
						value,
						label: t(`status.${value}`),
					}))}
					values={params.status}
					onValuesChange={(values) =>
						setFilters({ status: values as CampaignStatus[] })
					}
					allLabel={shared("allFeminine")}
					searchPlaceholder={shared("searchOptions")}
					emptyLabel={shared("emptyOptions")}
				/>
			}
		/>
	);
}
