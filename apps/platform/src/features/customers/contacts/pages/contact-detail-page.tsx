"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { cn } from "@offer-hub/ui/lib/utils";
import { ListChecks, Pencil, Trash2, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { contactListHref } from "../../lists/model/list-filters";
import {
	useChangeContactStatus,
	useContact,
	useContactLists,
} from "../api/hooks";
import { ContactFormDialog } from "../components/contact-form-dialog";
import { ConversationPanel } from "../components/conversation-panel";
import { DeleteContactDialog } from "../components/delete-contact-dialog";
import {
	formatDate,
	formatDateTime,
	formatWhatsapp,
	initials,
} from "../model/format";
import {
	nextContactStatus,
	STATUS_BADGE_CLASS,
	STATUS_DOT,
} from "../model/labels";

function Item({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="grid gap-1">
			<dt className="text-muted-foreground text-xs">{label}</dt>
			<dd className="min-w-0 break-words text-sm">{children}</dd>
		</div>
	);
}

/** Contact detail: data, lists and the conversation. */
export function ContactDetailPage({ id }: { id: string }) {
	const t = useTranslations("Contacts.detail");
	const contactT = useTranslations("Contacts");
	const access = usePermissions();
	const router = useRouter();
	const showError = useApiErrorToast();
	const contact = useContact(id);
	const lists = useContactLists(id);
	const stores = useStoreOptions();
	const changeStatus = useChangeContactStatus();
	const [editing, setEditing] = useState(false);
	const [deleting, setDeleting] = useState(false);

	if (!access.isLoading && !access.can("contact:read"))
		return <ForbiddenState />;
	if (contact.error) {
		if (contact.error instanceof ApiError && contact.error.status === 404) {
			return (
				<EmptyState
					icon={<UserRound />}
					title={t("notFound")}
					actions={
						<Button variant="outline" asChild>
							<Link href="/contacts">{t("back")}</Link>
						</Button>
					}
				/>
			);
		}
		return (
			<ScreenError
				error={contact.error}
				onRetry={() => void contact.refetch()}
			/>
		);
	}
	const c = contact.data;
	if (!c) {
		return (
			<div className="grid gap-4" data-testid="contact-loading">
				<Skeleton className="h-10 w-64" />
				<Skeleton className="h-64 w-full" />
			</div>
		);
	}
	const storeName = stores.data?.find((store) => store.id === c.storeId)?.name;
	const canUpdate = access.can("contact:update");
	const canDelete = access.can("contact:delete");
	const target = nextContactStatus(c.status);

	async function onChangeStatus() {
		if (!c) return;
		try {
			await changeStatus.mutateAsync({ id: c.id, status: target });
			toast.success(
				contactT("statusChanged", {
					name: c.name,
					status: contactT(`status.${target}`).toLowerCase(),
				}),
			);
		} catch (error) {
			showError(error);
		}
	}

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={c.name}
				description={`${formatWhatsapp(c.whatsapp)}${storeName ? ` · ${storeName}` : ""}`}
				current={c.name}
				actions={
					<>
						{canUpdate ? (
							<>
								<Button
									variant="outline"
									onClick={() => void onChangeStatus()}
									disabled={changeStatus.isPending}
								>
									{target === "active" ? t("activate") : t("inactivate")}
								</Button>
								<Button variant="outline" onClick={() => setEditing(true)}>
									<Pencil data-icon="inline-start" />
									{t("edit")}
								</Button>
							</>
						) : null}
						{canDelete ? (
							<Button variant="destructive" onClick={() => setDeleting(true)}>
								<Trash2 data-icon="inline-start" />
								{t("delete")}
							</Button>
						) : null}
					</>
				}
			/>
			<div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
				<div className="grid min-w-0 gap-4">
					<section className="rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
						<div className="mb-5 flex items-center gap-3">
							<span className="flex size-12 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
								{initials(c.name)}
							</span>
							<div className="min-w-0">
								<h2 className="font-heading text-lg">{t("data")}</h2>
								<span
									className={cn(
										"mt-1 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium text-xs",
										STATUS_BADGE_CLASS[c.status],
									)}
								>
									<span
										className={cn(
											"size-1.5 rounded-full",
											STATUS_DOT[c.status],
										)}
									/>
									{contactT(`status.${c.status}`)}
								</span>
							</div>
						</div>
						<dl className="grid gap-4 sm:grid-cols-2">
							<Item label={t("whatsapp")}>{formatWhatsapp(c.whatsapp)}</Item>
							<Item label={t("store")}>{storeName ?? "—"}</Item>
							<Item label={t("source")}>{contactT(`sources.${c.source}`)}</Item>
							<Item label={t("consent")}>
								{c.consent
									? c.consentAt
										? t("consentYes", { date: formatDate(c.consentAt) })
										: t("consentYesNoDate")
									: t("consentNo")}
							</Item>
							<Item label={t("createdAt")}>{formatDateTime(c.createdAt)}</Item>
							<Item label={t("lastMessageAt")}>
								{c.lastMessageAt ? formatDateTime(c.lastMessageAt) : t("never")}
							</Item>
							<div className="sm:col-span-2">
								<Item label={t("tags")}>
									{c.tags.length ? (
										<span className="flex flex-wrap gap-1">
											{c.tags.map((tag) => (
												<Badge key={tag} variant="secondary">
													{tag}
												</Badge>
											))}
										</span>
									) : (
										"—"
									)}
								</Item>
							</div>
							<div className="sm:col-span-2">
								<Item label={t("notes")}>
									<span className="whitespace-pre-wrap">
										{c.notes || (
											<span className="text-muted-foreground">
												{t("noNotes")}
											</span>
										)}
									</span>
								</Item>
							</div>
						</dl>
					</section>
					<section className="rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
						<h2 className="mb-3 flex items-center gap-2 font-heading text-lg">
							<ListChecks className="size-5 text-primary" />
							{t("lists")}
						</h2>
						{lists.isPending ? (
							<Skeleton className="h-6 w-48" />
						) : (lists.data ?? []).length === 0 ? (
							<p className="text-muted-foreground text-sm">{t("noLists")}</p>
						) : (
							<ul className="flex flex-wrap gap-2">
								{lists.data?.map((list) => (
									<li key={list.id}>
										<Link
											href={contactListHref(list.id)}
											className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 font-medium text-primary text-sm hover:bg-primary/15"
										>
											{list.name}
										</Link>
									</li>
								))}
							</ul>
						)}
					</section>
				</div>
				<div className="h-[560px] min-w-0 overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-foreground/10 lg:sticky lg:top-20">
					<ConversationPanel
						contact={c}
						storeName={storeName}
						canSend={access.can("messaging:send")}
						showDetailLink={false}
					/>
				</div>
			</div>
			<ContactFormDialog open={editing} onOpenChange={setEditing} contact={c} />
			<DeleteContactDialog
				contact={deleting ? c : null}
				onOpenChange={(open) => !open && setDeleting(false)}
				onDeleted={() => router.push("/contacts")}
			/>
		</div>
	);
}
