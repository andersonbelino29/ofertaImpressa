"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import {
	CalendarRange,
	Clock,
	FileInput,
	Package,
	Pencil,
	Power,
	Store,
	Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { Link, useRouter } from "@/i18n/navigation";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import {
	useApprovePromotion,
	useDisablePromotion,
	usePromotion,
} from "../api/hooks";
import { DeletePromotionDialog } from "../components/delete-promotion-dialog";
import { ItemsByCategory } from "../components/items-by-category";
import { promotionEditHref } from "../components/promotion-card";
import { ReactivateDialog } from "../components/reactivate-dialog";
import { ReceiptPreview } from "../components/receipt-preview";
import { StatusBadge } from "../components/status-badge";
import { formatDateTime, formatVigencia } from "../model/format";

export function PromotionDetailPage({ id }: { id: string }) {
	const t = useTranslations("Promotions");
	const access = usePermissions();
	const router = useRouter();
	const showError = useApiErrorToast();
	const query = usePromotion(id);
	const disable = useDisablePromotion();
	const approve = useApprovePromotion();
	const [enabling, setEnabling] = useState(false);
	const [deleting, setDeleting] = useState(false);

	if (!access.isLoading && !access.can("promotion:read"))
		return <ForbiddenState />;
	if (query.error)
		return (
			<ScreenError error={query.error} onRetry={() => void query.refetch()} />
		);
	const promotion = query.data;
	if (!promotion)
		return (
			<div className="flex flex-col gap-4" aria-busy="true">
				<Skeleton className="h-12 w-72" />
				<Skeleton className="h-24 w-full rounded-xl" />
				<Skeleton className="h-72 w-full rounded-xl" />
			</div>
		);

	const canUpdate = access.can("promotion:update");
	const pending = promotion.status === "pending";
	const inactive = promotion.status === "inactive";
	const facts = [
		{
			icon: Store,
			label: t("detail.store"),
			value: promotion.store?.name ?? t("list.card.noStore"),
		},
		{
			icon: CalendarRange,
			label: t("detail.vigencia"),
			value: formatVigencia(promotion.startsOn, promotion.endsOn),
		},
		{
			icon: Package,
			label: t("detail.items"),
			value: String(promotion.items.length),
		},
		{
			icon: Clock,
			label: t("detail.publishedAt"),
			value: formatDateTime(promotion.createdAt),
		},
		{
			icon: FileInput,
			label: t("detail.source"),
			value: t(`detail.sources.${promotion.source}`),
		},
	];

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<ReactivateDialog
				promotion={enabling ? promotion : null}
				onOpenChange={(open) => !open && setEnabling(false)}
			/>
			<DeletePromotionDialog
				promotion={deleting ? promotion : null}
				onOpenChange={(open) => !open && setDeleting(false)}
				onDeleted={() => router.push("/promotions")}
			/>
			<PageHeader
				title={promotion.name}
				crumbs={[{ title: t("list.title"), href: "/promotions" }]}
				current={promotion.name}
				actions={
					<>
						{canUpdate && pending ? (
							<Button
								disabled={approve.isPending}
								onClick={() =>
									approve.mutate(promotion.id, {
										onSuccess: (result) => toast.success(result.message),
										onError: showError,
									})
								}
							>
								{t("list.rowActions.approve")}
							</Button>
						) : null}
						{canUpdate && !pending ? (
							<>
								<Button variant="outline" asChild>
									<Link href={promotionEditHref(promotion.id)}>
										<Pencil data-icon="inline-start" />
										{t("list.rowActions.edit")}
									</Link>
								</Button>
								<Button
									variant="outline"
									disabled={disable.isPending}
									onClick={() =>
										inactive
											? setEnabling(true)
											: disable.mutate(promotion.id, {
													onSuccess: () => toast.success(t("toasts.disabled")),
													onError: showError,
												})
									}
								>
									<Power data-icon="inline-start" />
									{inactive
										? t("list.rowActions.enable")
										: t("list.rowActions.disable")}
								</Button>
							</>
						) : null}
						{access.can("promotion:delete") ? (
							<Button variant="destructive" onClick={() => setDeleting(true)}>
								<Trash2 data-icon="inline-start" />
								{pending
									? t("list.rowActions.reject")
									: t("list.rowActions.delete")}
							</Button>
						) : null}
					</>
				}
			/>
			<section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
				<div>
					<StatusBadge status={promotion.status} />
				</div>
				<dl className="grid min-w-0 @5xl/main:grid-cols-5 @xl/main:grid-cols-2 gap-4">
					{facts.map((fact) => (
						<div key={fact.label} className="flex min-w-0 items-start gap-3">
							<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
								<fact.icon className="size-4" />
							</span>
							<div className="min-w-0">
								<dt className="text-muted-foreground text-xs">{fact.label}</dt>
								<dd className="truncate font-medium text-sm">{fact.value}</dd>
							</div>
						</div>
					))}
				</dl>
			</section>
			<div className="grid min-w-0 @5xl/main:grid-cols-[minmax(0,1fr)_auto] gap-6">
				<ItemsByCategory items={promotion.items} />
				<ReceiptPreview items={promotion.items} />
			</div>
		</div>
	);
}
