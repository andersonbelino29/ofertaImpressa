"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	CalendarClock,
	FilePen,
	MessagesSquare,
	Plus,
	Send,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { useListState } from "@/features/shell/list/use-list-state";
import { ListScreen } from "@/features/shell/list-screen";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { useWhatsappStatus } from "@/features/shell/whatsapp/api/hooks";
import { isWhatsappConnected } from "@/features/shell/whatsapp/model/whatsapp";
import { Link } from "@/i18n/navigation";
import {
	useCampaignsPage,
	useCampaignsSummary,
	useContactListOptions,
} from "../api/hooks";
import {
	type CampaignAction,
	CampaignActionDialogs,
} from "../components/campaign-action-dialogs";
import { CampaignsTable } from "../components/campaigns-table";
import { ChannelBanner } from "../components/channel-banner";
import {
	CAMPAIGN_SORT_DEFAULT,
	type CampaignListParams,
	campaignListParams,
	campaignListQuery,
	NEW_CAMPAIGN_HREF,
} from "../model/filters";
import { namesById, shareOf } from "../model/names";

export function CampaignsPage() {
	const t = useTranslations("MessageCampaigns");
	const access = usePermissions();
	const whatsapp = useWhatsappStatus();
	const connected = isWhatsappConnected(whatsapp.data);
	const list = useListState<CampaignListParams>(
		campaignListParams,
		CAMPAIGN_SORT_DEFAULT,
	);
	const campaigns = useCampaignsPage(campaignListQuery(list.params));
	const summary = useCampaignsSummary();
	const stores = useStoreOptions();
	const lists = useContactListOptions();
	const storeNames = useMemo(() => namesById(stores.data), [stores.data]);
	const listNames = useMemo(() => namesById(lists.data), [lists.data]);
	const [action, setAction] = useState<CampaignAction | null>(null);
	const onAction = useCallback((next: CampaignAction) => setAction(next), []);

	if (!access.isLoading && !access.can("messaging:read"))
		return <ForbiddenState />;
	if (campaigns.error && !campaigns.data) {
		return (
			<ScreenError
				error={campaigns.error}
				onRetry={() => void campaigns.refetch()}
			/>
		);
	}

	const canSend = access.can("messaging:send");
	const s = summary.data;
	const total = s ? s.draft + s.scheduled + s.sent + s.canceled : 0;
	const value = (n: number | undefined) => (n === undefined ? "—" : String(n));
	const newButton = canSend ? (
		<Button asChild>
			<Link href={NEW_CAMPAIGN_HREF}>
				<Plus data-icon="inline-start" />
				{t("new")}
			</Link>
		</Button>
	) : null;

	return (
		<ListScreen
			title={t("title")}
			description={t("description")}
			actions={newButton}
			metrics={[
				{
					label: t("stats.drafts"),
					value: value(s?.draft),
					delta: t("stats.draftsMeta"),
					meta: t("stats.ofTotal", { share: shareOf(s?.draft ?? 0, total) }),
					bar: shareOf(s?.draft ?? 0, total),
					icon: FilePen,
					tone: "chart-3",
				},
				{
					label: t("stats.scheduled"),
					value: value(s?.scheduled),
					delta: t("stats.scheduledMeta"),
					meta: t("stats.ofTotal", {
						share: shareOf(s?.scheduled ?? 0, total),
					}),
					bar: shareOf(s?.scheduled ?? 0, total),
					icon: CalendarClock,
					tone: "chart-2",
				},
				{
					label: t("stats.sent"),
					value: value(s?.sent),
					delta: t("stats.sentMeta"),
					meta: t("stats.ofTotal", { share: shareOf(s?.sent ?? 0, total) }),
					bar: shareOf(s?.sent ?? 0, total),
					icon: Send,
					tone: "primary",
				},
				{
					label: t("stats.messages"),
					value: value(s?.messagesSent),
					delta: t("stats.messagesMeta"),
					meta: connected ? t("whatsapp.title") : t("simulator.title"),
					bar: s?.messagesSent ? 100 : 0,
					icon: MessagesSquare,
					tone: "primary",
				},
			]}
		>
			<ChannelBanner />
			<CampaignsTable
				list={list}
				result={campaigns}
				storeNames={storeNames}
				listNames={listNames}
				canSend={canSend}
				canManage={access.can("messaging:manage")}
				onAction={onAction}
				emptyAction={newButton ?? undefined}
			/>
			<CampaignActionDialogs action={action} onClose={() => setAction(null)} />
		</ListScreen>
	);
}
