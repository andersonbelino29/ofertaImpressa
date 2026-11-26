"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ListChecks, ListX, Plus, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { useListState } from "@/features/shell/list/use-list-state";
import { ListScreen } from "@/features/shell/list-screen";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { useRouter } from "@/i18n/navigation";
import { shareOf } from "../../contacts/model/format";
import { useContactListsPage, useContactListsSummary } from "../api/hooks";
import { ArchiveListDialog } from "../components/archive-list-dialog";
import { ListFormDialog } from "../components/list-form-dialog";
import { ListsTable } from "../components/lists-table";
import {
	contactListHref,
	LIST_SORT_DEFAULT,
	type ListListParams,
	listListParams,
	listListQuery,
} from "../model/list-filters";
import type { ContactList } from "../model/types";

export function ContactListsPage() {
	const t = useTranslations("Contacts.lists");
	const access = usePermissions();
	const router = useRouter();
	const list = useListState<ListListParams>(listListParams, LIST_SORT_DEFAULT);
	const lists = useContactListsPage(listListQuery(list.params));
	const summary = useContactListsSummary();
	const [creating, setCreating] = useState(false);
	const [editing, setEditing] = useState<ContactList | null>(null);
	const [archiving, setArchiving] = useState<ContactList | null>(null);
	const onEdit = useCallback((item: ContactList) => setEditing(item), []);
	const onArchive = useCallback((item: ContactList) => setArchiving(item), []);

	if (!access.isLoading && !access.can("contact:read"))
		return <ForbiddenState />;
	if (lists.error && !lists.data) {
		return (
			<ScreenError error={lists.error} onRetry={() => void lists.refetch()} />
		);
	}

	const items = lists.data?.items ?? [];
	const total = summary.data?.total;
	const members = items.reduce((sum, item) => sum + item.memberCount, 0);
	const emptyLists = items.filter((item) => item.memberCount === 0).length;
	const canCreate = access.can("contact:create");

	return (
		<ListScreen
			title={t("title")}
			description={t("description")}
			actions={
				canCreate ? (
					<Button onClick={() => setCreating(true)}>
						<Plus data-icon="inline-start" />
						{t("new")}
					</Button>
				) : null
			}
			metrics={[
				{
					label: t("stats.lists"),
					value: total === undefined ? "—" : String(total),
					delta: t("stats.listsMeta"),
					meta: t("description"),
					bar: total ? 100 : 0,
					icon: ListChecks,
					tone: "primary",
				},
				{
					label: t("stats.members"),
					value: lists.data ? String(members) : "—",
					delta: t("stats.membersMeta"),
					meta: t("members", { count: members }),
					bar: members ? 100 : 0,
					icon: UsersRound,
					tone: "chart-2",
				},
				{
					label: t("stats.empty"),
					value: lists.data ? String(emptyLists) : "—",
					delta: t("stats.emptyMeta"),
					meta: `${shareOf(emptyLists, items.length)}%`,
					bar: shareOf(emptyLists, items.length),
					icon: ListX,
					tone: "chart-3",
				},
			]}
		>
			<ListsTable
				list={list}
				result={lists}
				onEdit={onEdit}
				onArchive={onArchive}
				canUpdate={access.can("contact:update")}
				canDelete={access.can("contact:delete")}
				emptyAction={
					canCreate ? (
						<Button onClick={() => setCreating(true)}>
							<Plus data-icon="inline-start" />
							{t("new")}
						</Button>
					) : undefined
				}
			/>
			<ListFormDialog
				open={creating || editing !== null}
				list={editing}
				onOpenChange={(open) => {
					if (!open) {
						setCreating(false);
						setEditing(null);
					}
				}}
				onSaved={(saved) => {
					if (creating) router.push(contactListHref(saved.id));
				}}
			/>
			<ArchiveListDialog
				list={archiving}
				onOpenChange={(open) => !open && setArchiving(null)}
			/>
		</ListScreen>
	);
}
