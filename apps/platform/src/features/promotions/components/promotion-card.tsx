"use client";

import { RowActions } from "@offer-hub/ui/components/row-actions";
import { cn } from "@offer-hub/ui/lib/utils";
import { CalendarRange, Package, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatDateTime, formatVigencia } from "../model/format";
import type { PromotionListItem } from "../model/types";
import { StatusBadge } from "./status-badge";

export const promotionViewHref = (id: string) => `/promotions/${id}` as const;
export const promotionEditHref = (id: string) =>
	`/promotions/${id}/edit` as const;

const ACCENT = {
	pending: "before:bg-chart-4",
	active: "before:bg-primary",
	scheduled: "before:bg-chart-2",
	inactive: "before:bg-muted-foreground/30",
} as const;

/** One published promotion: name, store, vigência, items, status and actions. */
export function PromotionCard({
	promotion,
	canUpdate,
	canDelete,
	onApprove,
	onDisable,
	onEnable,
	onDelete,
}: {
	promotion: PromotionListItem;
	canUpdate: boolean;
	canDelete: boolean;
	onApprove: (promotion: PromotionListItem) => void;
	onDisable: (promotion: PromotionListItem) => void;
	onEnable: (promotion: PromotionListItem) => void;
	onDelete: (promotion: PromotionListItem) => void;
}) {
	const t = useTranslations("Promotions.list");
	const pending = promotion.status === "pending";
	const inactive = promotion.status === "inactive";
	return (
		<li
			className={cn(
				"relative flex min-w-0 @3xl/main:flex-row flex-col @3xl/main:items-center @3xl/main:gap-6 gap-3 overflow-hidden rounded-xl bg-card p-4 pl-5 shadow-sm ring-1 ring-foreground/10 transition-shadow before:absolute before:inset-y-0 before:left-0 before:w-1 hover:shadow-md",
				ACCENT[promotion.status],
				promotion.status === "active" && "bg-primary/[0.03]",
			)}
		>
			<div className="min-w-0 flex-1">
				<div className="flex min-w-0 items-start justify-between gap-2">
					<Link
						href={promotionViewHref(promotion.id)}
						className="min-w-0 truncate font-semibold text-base hover:text-primary hover:underline"
					>
						{promotion.name}
					</Link>
					<div className="flex @3xl/main:hidden shrink-0 items-center gap-1">
						<StatusBadge status={promotion.status} />
					</div>
				</div>
				<p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-muted-foreground text-xs">
					<Store className="size-3.5 shrink-0" />
					<span className="truncate">
						{t("card.store", {
							store: promotion.store?.name ?? t("card.noStore"),
						})}
					</span>
					<span aria-hidden>·</span>
					<span>
						{t("card.publishedAt", {
							date: formatDateTime(promotion.createdAt),
						})}
					</span>
				</p>
			</div>
			<dl className="@3xl/main:flex grid @3xl/main:shrink-0 grid-cols-2 @3xl/main:items-center @3xl/main:gap-8 gap-3 text-sm">
				<div className="min-w-0">
					<dt className="flex items-center gap-1 text-muted-foreground text-xs">
						<CalendarRange className="size-3.5" />
						{t("card.vigencia")}
					</dt>
					<dd className="font-medium tabular-nums">
						{formatVigencia(promotion.startsOn, promotion.endsOn)}
					</dd>
				</div>
				<div>
					<dt className="flex items-center gap-1 text-muted-foreground text-xs">
						<Package className="size-3.5" />
						{t("card.items")}
					</dt>
					<dd className="font-medium tabular-nums">{promotion.itemCount}</dd>
				</div>
			</dl>
			<div className="flex @3xl/main:w-36 @3xl/main:shrink-0 items-center justify-end gap-2">
				<span className="@3xl/main:inline-flex hidden">
					<StatusBadge status={promotion.status} />
				</span>
				<RowActions
					label={t("rowActions.more")}
					actions={[
						{
							label: t("rowActions.view"),
							link: (
								<Link href={promotionViewHref(promotion.id)}>
									{t("rowActions.view")}
								</Link>
							),
						},
						{
							label: t("rowActions.edit"),
							hidden: !canUpdate || pending,
							link: (
								<Link href={promotionEditHref(promotion.id)}>
									{t("rowActions.edit")}
								</Link>
							),
						},
						{
							label: t("rowActions.approve"),
							hidden: !canUpdate || !pending,
							onSelect: () => onApprove(promotion),
						},
						{
							label: inactive
								? t("rowActions.enable")
								: t("rowActions.disable"),
							hidden: !canUpdate || pending,
							onSelect: () =>
								inactive ? onEnable(promotion) : onDisable(promotion),
						},
						{
							label: pending ? t("rowActions.reject") : t("rowActions.delete"),
							destructive: true,
							hidden: !canDelete,
							onSelect: () => onDelete(promotion),
						},
					]}
				/>
			</div>
		</li>
	);
}
