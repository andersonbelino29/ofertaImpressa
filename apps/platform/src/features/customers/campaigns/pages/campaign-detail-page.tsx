"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	DescriptionItem,
	DescriptionList,
} from "@offer-hub/ui/components/description-list";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { FormSectionTitle } from "@offer-hub/ui/components/form-section";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import {
	Ban,
	CalendarClock,
	Megaphone,
	Pencil,
	Send,
	Sparkles,
	Trash2,
	UsersRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsBoolean, useQueryState } from "nuqs";
import { useMemo, useState } from "react";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { Panel } from "@/features/shell/forms/panel";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/api-error";
import { useCampaign, useContactListOptions } from "../api/hooks";
import {
	type CampaignAction,
	CampaignActionDialogs,
} from "../components/campaign-action-dialogs";
import { CampaignForm } from "../components/campaign-form";
import { SimulatorBanner } from "../components/simulator-banner";
import { CampaignStatusBadge } from "../components/status-badge";
import { StatusTimeline } from "../components/status-timeline";
import { WhatsappPreview } from "../components/whatsapp-preview";
import { campaignFormOf } from "../model/campaign-form";
import { CAMPAIGNS_HREF } from "../model/filters";
import { formatDateTime } from "../model/format";
import { campaignAbilities } from "../model/labels";
import { namesById } from "../model/names";

export function CampaignDetailPage({ id }: { id: string }) {
	const t = useTranslations("MessageCampaigns");
	const access = usePermissions();
	const router = useRouter();
	const campaign = useCampaign(id);
	const stores = useStoreOptions();
	const lists = useContactListOptions();
	const storeNames = useMemo(() => namesById(stores.data), [stores.data]);
	const listNames = useMemo(() => namesById(lists.data), [lists.data]);
	const [edit, setEdit] = useQueryState(
		"edit",
		parseAsBoolean.withDefault(false),
	);
	const [action, setAction] = useState<CampaignAction | null>(null);

	if (!access.isLoading && !access.can("messaging:read"))
		return <ForbiddenState />;
	if (campaign.error) {
		if (campaign.error instanceof ApiError && campaign.error.status === 404) {
			return (
				<EmptyState
					icon={<Megaphone />}
					title={t("detail.notFound")}
					actions={
						<Button asChild variant="outline">
							<Link href={CAMPAIGNS_HREF}>{t("detail.back")}</Link>
						</Button>
					}
				/>
			);
		}
		return (
			<ScreenError
				error={campaign.error}
				onRetry={() => void campaign.refetch()}
			/>
		);
	}
	if (!campaign.data) return <DetailSkeleton />;

	const data = campaign.data;
	const can = campaignAbilities(data.status);
	const canSend = access.can("messaging:send");
	const storeName = data.storeId
		? (storeNames.get(data.storeId) ?? "—")
		: t("allStores");
	const listName = data.listId
		? (listNames.get(data.listId) ?? t("unknownList"))
		: t("allContacts");

	if (edit && can.edit && canSend) {
		return (
			<div className="flex min-w-0 flex-col gap-6">
				<PageHeader
					title={t("form.editTitle")}
					description={data.name}
					crumbs={[{ title: t("title"), href: CAMPAIGNS_HREF }]}
					current={data.name}
				/>
				<CampaignForm
					campaign={data}
					defaultValues={campaignFormOf(data)}
					onDone={() => void setEdit(null)}
					onCancel={() => void setEdit(null)}
				/>
			</div>
		);
	}

	const actions = (
		<div className="flex flex-wrap gap-2">
			{canSend && can.edit ? (
				<Button variant="outline" onClick={() => void setEdit(true)}>
					<Pencil data-icon="inline-start" />
					{t("actions.edit")}
				</Button>
			) : null}
			{canSend && can.cancel ? (
				<Button
					variant="outline"
					onClick={() => setAction({ kind: "cancel", campaign: data })}
				>
					<Ban data-icon="inline-start" />
					{t("actions.cancel")}
				</Button>
			) : null}
			{canSend && can.schedule ? (
				<Button
					variant="secondary"
					onClick={() => setAction({ kind: "schedule", campaign: data })}
				>
					<CalendarClock data-icon="inline-start" />
					{data.status === "scheduled"
						? t("actions.reschedule")
						: t("actions.schedule")}
				</Button>
			) : null}
			{canSend && can.send ? (
				<Button onClick={() => setAction({ kind: "send", campaign: data })}>
					<Send data-icon="inline-start" />
					{t("actions.send")}
				</Button>
			) : null}
			{access.can("messaging:manage") && can.delete ? (
				<Button
					variant="destructive"
					onClick={() => setAction({ kind: "delete", campaign: data })}
				>
					<Trash2 data-icon="inline-start" />
					{t("actions.delete")}
				</Button>
			) : null}
		</div>
	);

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={data.name}
				description={t("description")}
				crumbs={[{ title: t("title"), href: CAMPAIGNS_HREF }]}
				current={data.name}
				actions={actions}
			/>
			<SimulatorBanner />
			<div className="grid min-w-0 @5xl/main:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] gap-6">
				<div className="flex min-w-0 flex-col gap-6">
					<Panel>
						<FormSectionTitle
							title={t("detail.overview")}
							aside={<CampaignStatusBadge status={data.status} />}
						/>
						<div className="mb-5 flex items-center gap-3 rounded-lg bg-primary/5 p-4 ring-1 ring-primary/10">
							<span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
								<UsersRound className="size-5" />
							</span>
							<div>
								<p className="text-muted-foreground text-xs">
									{t("detail.recipients")}
								</p>
								<p className="font-heading font-semibold text-2xl tabular-nums">
									{data.status === "sent"
										? t("detail.recipientsValue", {
												count: data.recipientsCount,
											})
										: "—"}
								</p>
							</div>
						</div>
						<DescriptionList>
							<DescriptionItem label={t("detail.store")}>
								{storeName}
							</DescriptionItem>
							<DescriptionItem label={t("detail.list")}>
								{listName}
							</DescriptionItem>
							<DescriptionItem label={t("detail.aiGenerated")}>
								{data.aiGenerated ? (
									<span className="inline-flex items-center gap-1">
										<Sparkles className="size-3.5 text-primary" />
										{t("detail.yes")}
									</span>
								) : (
									t("detail.no")
								)}
							</DescriptionItem>
							<DescriptionItem label={t("detail.createdAt")}>
								{formatDateTime(data.createdAt)}
							</DescriptionItem>
							<DescriptionItem label={t("detail.scheduledAt")}>
								{data.scheduledAt ? formatDateTime(data.scheduledAt) : "—"}
							</DescriptionItem>
							<DescriptionItem label={t("detail.sentAt")}>
								{data.sentAt ? formatDateTime(data.sentAt) : "—"}
							</DescriptionItem>
						</DescriptionList>
					</Panel>
					<Panel>
						<FormSectionTitle title={t("detail.message")} />
						<p className="whitespace-pre-wrap break-words rounded-lg bg-muted/40 p-4 font-mono text-sm leading-relaxed">
							{data.body}
						</p>
					</Panel>
				</div>
				<aside className="flex min-w-0 flex-col gap-6">
					<Panel>
						<FormSectionTitle title={t("detail.timeline")} />
						<StatusTimeline campaign={data} />
					</Panel>
					<WhatsappPreview
						body={data.body}
						storeName={data.storeId ? storeNames.get(data.storeId) : undefined}
					/>
					<p className="text-muted-foreground text-xs">
						{t("detail.disclaimer")}
					</p>
				</aside>
			</div>
			<CampaignActionDialogs
				action={action}
				onClose={() => setAction(null)}
				onDeleted={() => router.push(CAMPAIGNS_HREF)}
			/>
		</div>
	);
}

function DetailSkeleton() {
	return (
		<div className="flex min-w-0 flex-col gap-6" aria-busy="true">
			<Skeleton className="h-10 w-64" />
			<div className="grid @5xl/main:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] gap-6">
				<Skeleton className="h-80 rounded-xl" />
				<Skeleton className="h-80 rounded-xl" />
			</div>
		</div>
	);
}
