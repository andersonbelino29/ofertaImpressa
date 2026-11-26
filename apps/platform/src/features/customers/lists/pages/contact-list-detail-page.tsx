"use client";

import { Button } from "@offer-hub/ui/components/button";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { ListChecks, Pencil, Trash2, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { useListState } from "@/features/shell/list/use-list-state";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import type { Contact } from "../../contacts/model/types";
import {
	useContactList,
	useListMembers,
	useRemoveListMember,
} from "../api/hooks";
import { AddMembersDialog } from "../components/add-members-dialog";
import { ArchiveListDialog } from "../components/archive-list-dialog";
import { ListFormDialog } from "../components/list-form-dialog";
import { MembersTable } from "../components/members-table";
import {
	type ListListParams,
	MEMBER_SORT_DEFAULT,
	memberListParams,
	memberListQuery,
} from "../model/list-filters";

export function ContactListDetailPage({ id }: { id: string }) {
	const t = useTranslations("Contacts.lists");
	const detail = useTranslations("Contacts.lists.detail");
	const access = usePermissions();
	const router = useRouter();
	const showError = useApiErrorToast();
	const contactList = useContactList(id);
	const list = useListState<ListListParams>(
		memberListParams,
		MEMBER_SORT_DEFAULT,
	);
	const members = useListMembers(id, memberListQuery(list.params));
	const remove = useRemoveListMember();
	const [adding, setAdding] = useState(false);
	const [editing, setEditing] = useState(false);
	const [archiving, setArchiving] = useState(false);
	const [removingId, setRemovingId] = useState<string | null>(null);

	const onRemove = useCallback(
		async (contact: Contact) => {
			setRemovingId(contact.id);
			try {
				await remove.mutateAsync({ id, contactId: contact.id });
				toast.success(detail("removed", { name: contact.name }));
			} catch (error) {
				showError(error);
			} finally {
				setRemovingId(null);
			}
		},
		[remove, id, detail, showError],
	);

	if (!access.isLoading && !access.can("contact:read"))
		return <ForbiddenState />;
	if (contactList.error) {
		if (
			contactList.error instanceof ApiError &&
			contactList.error.status === 404
		) {
			return (
				<EmptyState
					icon={<ListChecks />}
					title={detail("notFound")}
					actions={
						<Button variant="outline" asChild>
							<Link href="/contact-lists">{t("title")}</Link>
						</Button>
					}
				/>
			);
		}
		return (
			<ScreenError
				error={contactList.error}
				onRetry={() => void contactList.refetch()}
			/>
		);
	}
	const data = contactList.data;
	if (!data) {
		return (
			<div className="grid gap-4" data-testid="list-loading">
				<Skeleton className="h-10 w-64" />
				<Skeleton className="h-64 w-full" />
			</div>
		);
	}
	const canUpdate = access.can("contact:update");

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={data.name}
				description={data.description || t("noDescription")}
				current={data.name}
				actions={
					<>
						{canUpdate ? (
							<>
								<Button onClick={() => setAdding(true)}>
									<UserPlus data-icon="inline-start" />
									{detail("addMembers")}
								</Button>
								<Button variant="outline" onClick={() => setEditing(true)}>
									<Pencil data-icon="inline-start" />
									{t("edit.action")}
								</Button>
							</>
						) : null}
						{access.can("contact:delete") ? (
							<Button variant="destructive" onClick={() => setArchiving(true)}>
								<Trash2 data-icon="inline-start" />
								{detail("archive")}
							</Button>
						) : null}
					</>
				}
			/>
			<div className="flex flex-wrap items-center gap-2 text-sm">
				<span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 font-medium text-primary">
					<ListChecks className="size-4" />
					{t("members", { count: data.memberCount })}
				</span>
			</div>
			<MembersTable
				list={list}
				result={members}
				canUpdate={canUpdate}
				onRemove={(contact) => void onRemove(contact)}
				removingId={removingId}
				emptyAction={
					canUpdate ? (
						<Button onClick={() => setAdding(true)}>
							<UserPlus data-icon="inline-start" />
							{detail("addMembers")}
						</Button>
					) : undefined
				}
			/>
			<AddMembersDialog list={data} open={adding} onOpenChange={setAdding} />
			<ListFormDialog open={editing} onOpenChange={setEditing} list={data} />
			<ArchiveListDialog
				list={archiving ? data : null}
				onOpenChange={(open) => !open && setArchiving(false)}
				onArchived={() => router.push("/contact-lists")}
			/>
		</div>
	);
}
