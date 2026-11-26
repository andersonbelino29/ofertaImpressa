"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	CalendarClock,
	CircleOff,
	ClipboardList,
	DatabaseZap,
	Download,
	FileSpreadsheet,
	FileText,
	PackageCheck,
	Plus,
	Tag,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { useListState } from "@/features/shell/list/use-list-state";
import { ListScreen } from "@/features/shell/list-screen";
import { share } from "@/features/shell/metric-cards";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { Link } from "@/i18n/navigation";
import { usePromotions, usePromotionsSummary } from "../api/hooks";
import { PromotionsList } from "../components/promotions-list";
import {
	PROMOTION_SORT_DEFAULT,
	type PromotionListParams,
	promotionListParams,
	promotionListQuery,
	summaryQuery,
} from "../model/filters";
import { TEMPLATE_HREF } from "../model/labels";

export function PromotionsPage() {
	const t = useTranslations("Promotions.list");
	const access = usePermissions();
	const list = useListState<PromotionListParams>(
		promotionListParams,
		PROMOTION_SORT_DEFAULT,
	);
	const promotions = usePromotions(promotionListQuery(list.params));
	const summary = usePromotionsSummary(summaryQuery(list.params.store));

	if (!access.isLoading && !access.can("promotion:read"))
		return <ForbiddenState />;
	if (promotions.error && !promotions.data) {
		return (
			<ScreenError
				error={promotions.error}
				onRetry={() => void promotions.refetch()}
			/>
		);
	}

	const s = summary.data;
	const total =
		(s?.pending ?? 0) +
		(s?.active ?? 0) +
		(s?.scheduled ?? 0) +
		(s?.inactive ?? 0);
	const value = (n: number | undefined) => (n === undefined ? "—" : String(n));
	const shareOf = (n: number | undefined) =>
		t("stats.share", { share: share(n ?? 0, total) });
	const canCreate = access.can("promotion:create");

	return (
		<ListScreen
			title={t("title")}
			description={t("description")}
			actions={
				<>
					{canCreate ? (
						<>
							<Button asChild>
								<Link href="/promotions/import-sysmo">
									<DatabaseZap data-icon="inline-start" />
									{t("actions.importSysmo")}
								</Link>
							</Button>
							<Button asChild>
								<Link href="/promotions/import">
									<FileSpreadsheet data-icon="inline-start" />
									{t("actions.importSheet")}
								</Link>
							</Button>
							<Button asChild>
								<Link href="/promotions/import-report">
									<FileText data-icon="inline-start" />
									{t("actions.importReport")}
								</Link>
							</Button>
							<Button asChild>
								<Link href="/promotions/new">
									<Plus data-icon="inline-start" />
									{t("actions.manual")}
								</Link>
							</Button>
						</>
					) : null}
					<Button variant="secondary" asChild>
						<a href={TEMPLATE_HREF} download>
							<Download data-icon="inline-start" />
							{t("actions.template")}
						</a>
					</Button>
				</>
			}
			metrics={[
				{
					label: t("stats.pending"),
					value: value(s?.pending),
					unit: t("stats.unit"),
					delta: shareOf(s?.pending),
					meta: t("stats.pendingMeta"),
					bar: share(s?.pending ?? 0, total),
					icon: ClipboardList,
					tone: "chart-4",
				},
				{
					label: t("stats.active"),
					value: value(s?.active),
					unit: t("stats.unit"),
					delta: shareOf(s?.active),
					meta: t("stats.activeMeta"),
					bar: share(s?.active ?? 0, total),
					icon: Tag,
					tone: "primary",
				},
				{
					label: t("stats.scheduled"),
					value: value(s?.scheduled),
					unit: t("stats.unit"),
					delta: shareOf(s?.scheduled),
					meta: t("stats.scheduledMeta"),
					bar: share(s?.scheduled ?? 0, total),
					icon: CalendarClock,
					tone: "chart-2",
				},
				{
					label: t("stats.inactive"),
					value: value(s?.inactive),
					unit: t("stats.unit"),
					delta: shareOf(s?.inactive),
					meta: t("stats.inactiveMeta"),
					bar: share(s?.inactive ?? 0, total),
					icon: CircleOff,
					tone: "destructive",
				},
				{
					label: t("stats.items"),
					value: value(s?.activeItems),
					unit: t("stats.itemsUnit"),
					delta: t("stats.itemsMeta"),
					meta: "",
					bar: s?.activeItems ? 100 : 0,
					icon: PackageCheck,
					tone: "chart-3",
				},
			]}
		>
			<PromotionsList
				list={list}
				result={promotions}
				canUpdate={access.can("promotion:update")}
				canDelete={access.can("promotion:delete")}
			/>
		</ListScreen>
	);
}
