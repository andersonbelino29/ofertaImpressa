"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetTitle,
} from "@offer-hub/ui/components/sheet";
import {
	BadgeCheck,
	Download,
	MessageSquareHeart,
	Plus,
	Repeat2,
	Sparkles,
	Upload,
	UserPlus,
	UsersRound,
	Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { useListState } from "@/features/shell/list/use-list-state";
import { ListScreen } from "@/features/shell/list-screen";
import type { MetricCard } from "@/features/shell/metric-cards";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { ALL_STORES } from "@/features/shell/stores/store-options";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link } from "@/i18n/navigation";
import { saveFile } from "@/lib/api/save-file";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useContactListsSummary } from "../../lists/api/hooks";
import { contactsApi } from "../api/contacts-api";
import {
	useChangeContactStatus,
	useContacts,
	useContactsSummary,
	useEngagementToday,
} from "../api/hooks";
import { BulkActionsBar } from "../components/bulk-actions-bar";
import { ContactFormDialog } from "../components/contact-form-dialog";
import { ContactTabs } from "../components/contact-tabs";
import { ContactsTable } from "../components/contacts-table";
import {
	ConversationEmpty,
	ConversationPanel,
} from "../components/conversation-panel";
import { DeleteContactDialog } from "../components/delete-contact-dialog";
import { WelcomeDialog } from "../components/welcome-dialog";
import {
	CONTACT_SORT_DEFAULT,
	type ContactListParams,
	contactExportQuery,
	contactListParams,
	contactListQuery,
	storeIdsOf,
} from "../model/contact-filters";
import { formatPercent, formatRate, shareOf } from "../model/format";
import { nextContactStatus } from "../model/labels";
import type { Contact } from "../model/types";
import { useWideLayout } from "../model/use-wide-layout";

export function ContactsPage() {
	const t = useTranslations("Contacts");
	const stats = useTranslations("Contacts.stats");
	const showError = useApiErrorToast();
	const access = usePermissions();
	const wide = useWideLayout();
	const list = useListState<ContactListParams>(
		contactListParams,
		CONTACT_SORT_DEFAULT,
	);
	const { params } = list;
	const storeIds = storeIdsOf(params.store);
	const contacts = useContacts(contactListQuery(params));
	const summary = useContactsSummary(storeIds);
	const engagement = useEngagementToday(storeIds?.[0]);
	const listsSummary = useContactListsSummary();
	const stores = useStoreOptions();
	const changeStatus = useChangeContactStatus();

	const [selectedIds, setSelectedIds] = useState<string[]>([]);
	const [active, setActive] = useState<Contact | null>(null);
	const [editing, setEditing] = useState<Contact | null>(null);
	const [creating, setCreating] = useState(false);
	const [deleting, setDeleting] = useState<Contact | null>(null);
	const [welcomeOpen, setWelcomeOpen] = useState(false);
	const [exporting, setExporting] = useState(false);

	const storeName = useCallback(
		(id: string) => stores.data?.find((store) => store.id === id)?.name,
		[stores.data],
	);
	// the open conversation follows the latest data of its row
	const current = useMemo(
		() =>
			active
				? (contacts.data?.items.find((item) => item.id === active.id) ?? active)
				: null,
		[active, contacts.data],
	);

	const onChangeStatus = useCallback(
		async (contact: Contact) => {
			const status = nextContactStatus(contact.status);
			try {
				await changeStatus.mutateAsync({ id: contact.id, status });
				toast.success(
					t("statusChanged", {
						name: contact.name,
						status: t(`status.${status}`).toLowerCase(),
					}),
				);
			} catch (error) {
				showError(error);
			}
		},
		[changeStatus, showError, t],
	);

	async function onExport() {
		setExporting(true);
		try {
			const blob = await contactsApi.contacts.exportCsv(
				contactExportQuery(params),
			);
			saveFile(blob, "contatos.csv");
			toast.success(t("actions.exported"));
		} catch (error) {
			showError(error);
		} finally {
			setExporting(false);
		}
	}

	if (!access.isLoading && !access.can("contact:read"))
		return <ForbiddenState />;
	if (contacts.error && !contacts.data) {
		return (
			<ScreenError
				error={contacts.error}
				onRetry={() => void contacts.refetch()}
			/>
		);
	}

	const s = summary.data;
	const total = s?.total ?? 0;
	const value = (n: number | undefined) =>
		n === undefined ? "—" : n.toLocaleString("pt-BR");
	const e = engagement.data;
	const metrics: MetricCard[] = [
		{
			label: stats("total"),
			value: value(s?.total),
			delta: stats("totalMeta"),
			meta: stats("inactiveMeta", { count: s?.inactive ?? 0 }),
			bar: total ? 100 : 0,
			icon: UsersRound,
			tone: "primary",
		},
		{
			label: stats("new"),
			value: value(s?.new72h),
			delta: stats("newMeta"),
			meta: formatPercent(s?.new72h ?? 0, total),
			bar: shareOf(s?.new72h ?? 0, total),
			icon: UserPlus,
			tone: "chart-2",
		},
		{
			label: stats("active"),
			value: value(s?.active),
			delta: stats("shareMeta", {
				percent: formatPercent(s?.active ?? 0, total),
			}),
			meta: stats("activeMeta"),
			bar: shareOf(s?.active ?? 0, total),
			icon: Zap,
			tone: "primary",
		},
		{
			label: stats("consent"),
			value: value(s?.consent),
			delta: stats("shareMeta", {
				percent: formatPercent(s?.consent ?? 0, total),
			}),
			meta: stats("consentMeta"),
			bar: shareOf(s?.consent ?? 0, total),
			icon: BadgeCheck,
			tone: "chart-3",
		},
		{
			label: stats("conversion"),
			value: e ? formatRate(e.conversionRate) : "—",
			delta: e
				? stats("conversionMeta", { yes: e.yes, interactions: e.interactions })
				: stats("unavailable"),
			meta: stats("today"),
			bar: e ? Math.min(100, Math.round(e.conversionRate)) : 0,
			icon: Sparkles,
			tone: "chart-2",
		},
		{
			label: stats("recurrence"),
			value: e ? formatRate(e.recurrenceRate) : "—",
			delta: e
				? stats("recurrenceMeta", { registered: e.registered })
				: stats("unavailable"),
			meta: stats("today"),
			bar: e ? Math.min(100, Math.round(e.recurrenceRate)) : 0,
			icon: Repeat2,
			tone: "chart-3",
		},
	];

	const canCreate = access.can("contact:create");
	const canUpdate = access.can("contact:update");
	const canDelete = access.can("contact:delete");
	const canSend = access.can("messaging:send");

	const conversation = current ? (
		<ConversationPanel
			key={current.id}
			contact={current}
			storeName={storeName(current.storeId)}
			canSend={canSend}
		/>
	) : null;

	return (
		<ListScreen
			title={t("title")}
			description={t("description")}
			actions={
				<>
					<StoreSelect
						value={params.store}
						onChange={(store) => {
							setSelectedIds([]);
							list.setFilters({ store });
						}}
						className="h-9 sm:w-52"
					/>
					{access.can("messaging:manage") ? (
						<Button variant="outline" onClick={() => setWelcomeOpen(true)}>
							<MessageSquareHeart data-icon="inline-start" />
							{t("actions.welcome")}
						</Button>
					) : null}
					{canCreate ? (
						<Button variant="outline" asChild>
							<Link href="/contacts/import">
								<Upload data-icon="inline-start" />
								{t("actions.import")}
							</Link>
						</Button>
					) : null}
					{access.can("messaging:send") ? (
						<Button asChild>
							<Link href={"/message-campaigns/new" as "/contacts"}>
								<Plus data-icon="inline-start" />
								{t("actions.newCampaign")}
							</Link>
						</Button>
					) : null}
				</>
			}
			metrics={metrics}
		>
			<div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(340px,0.75fr)]">
				<ContactsTable
					list={list}
					result={contacts}
					selectedIds={selectedIds}
					onSelectedIdsChange={setSelectedIds}
					activeId={current?.id}
					onOpen={setActive}
					onEdit={setEditing}
					onDelete={setDeleting}
					onChangeStatus={(contact) => void onChangeStatus(contact)}
					canUpdate={canUpdate}
					canDelete={canDelete}
					header={
						<div className="flex min-w-0 flex-col gap-3">
							<ContactTabs
								value={params.tab}
								onChange={(tab) => {
									setSelectedIds([]);
									list.setFilters({ tab });
								}}
								counts={s?.tabs}
								listsCount={listsSummary.data?.total}
							/>
							<BulkActionsBar
								selectedIds={selectedIds}
								onClear={() => setSelectedIds([])}
								canUpdate={canUpdate}
								canDelete={canDelete}
							/>
						</div>
					}
					toolbarTrailing={
						<div className="ms-auto flex items-center gap-2">
							<Button
								variant="outline"
								size="sm"
								disabled={exporting}
								onClick={() => void onExport()}
							>
								<Download data-icon="inline-start" />
								<span className="hidden sm:inline">{t("actions.export")}</span>
							</Button>
							{canCreate ? (
								<Button size="sm" onClick={() => setCreating(true)}>
									<UserPlus data-icon="inline-start" />
									<span className="hidden sm:inline">
										{t("actions.newContact")}
									</span>
								</Button>
							) : null}
						</div>
					}
					emptyAction={
						canCreate ? (
							<Button variant="outline" asChild>
								<Link href="/contacts/import">{t("actions.import")}</Link>
							</Button>
						) : undefined
					}
				/>
				{wide ? (
					<aside className="sticky top-20 hidden h-[calc(100dvh-7rem)] min-h-[520px] overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-foreground/10 xl:block">
						{conversation ?? <ConversationEmpty />}
					</aside>
				) : null}
			</div>

			{wide ? null : (
				<Sheet
					open={current !== null}
					onOpenChange={(open) => !open && setActive(null)}
				>
					<SheetContent
						side="right"
						className="w-full gap-0 p-0 data-[side=right]:w-full sm:max-w-md"
					>
						<SheetTitle className="sr-only">
							{t("conversation.title")}
						</SheetTitle>
						<SheetDescription className="sr-only">
							{current?.name}
						</SheetDescription>
						{conversation}
					</SheetContent>
				</Sheet>
			)}

			<ContactFormDialog
				open={creating || editing !== null}
				onOpenChange={(open) => {
					if (!open) {
						setCreating(false);
						setEditing(null);
					}
				}}
				contact={editing}
				defaultStoreId={params.store === ALL_STORES ? "" : params.store}
			/>
			<DeleteContactDialog
				contact={deleting}
				onOpenChange={(open) => !open && setDeleting(null)}
				onDeleted={(contact) => {
					if (active?.id === contact.id) setActive(null);
					setSelectedIds((ids) => ids.filter((id) => id !== contact.id));
				}}
			/>
			<WelcomeDialog
				open={welcomeOpen}
				onOpenChange={setWelcomeOpen}
				initialStoreId={params.store}
			/>
		</ListScreen>
	);
}
