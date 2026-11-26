"use client";

import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { useRouter } from "@/i18n/navigation";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { usePromotion, useUpdatePromotion } from "../api/hooks";
import { ProcessingOverlay } from "../components/processing-overlay";
import { promotionViewHref } from "../components/promotion-card";
import { PromotionEditor } from "../components/promotion-editor";
import { type Draft, draftFromPromotion, toItemInputs } from "../model/draft";
import { fieldErrorsOf } from "../model/problem";

export function EditPromotionPage({ id }: { id: string }) {
	const t = useTranslations("Promotions");
	const access = usePermissions();
	const router = useRouter();
	const showError = useApiErrorToast();
	const query = usePromotion(id);
	const save = useUpdatePromotion(id);
	const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

	if (!access.isLoading && !access.can("promotion:update"))
		return <ForbiddenState />;
	if (query.error)
		return (
			<ScreenError error={query.error} onRetry={() => void query.refetch()} />
		);
	const promotion = query.data;

	const submit = (draft: Draft) => {
		if (!promotion) return;
		setServerErrors({});
		save.mutate(
			{
				name: draft.name.trim(),
				startsOn: draft.startsOn,
				endsOn: draft.endsOn,
				items: toItemInputs(draft.items),
				replicateToStoreIds: draft.storeIds.filter(
					(s) => s !== promotion.storeId,
				),
			},
			{
				onSuccess: (result) => {
					toast.success(result.message);
					router.push(promotionViewHref(id));
				},
				onError: (error) => {
					setServerErrors(fieldErrorsOf(error));
					showError(error);
				},
			},
		);
	};

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={t("edit.title")}
				description={promotion?.name}
				crumbs={[{ title: t("list.title"), href: "/promotions" }]}
				current={t("edit.title")}
			/>
			<ProcessingOverlay kind={save.isPending ? "publishing" : null} />
			{promotion ? (
				<PromotionEditor
					key={promotion.id}
					mode="edit"
					initial={draftFromPromotion(promotion)}
					submitLabel={t("editor.save")}
					submittingLabel={t("editor.saving")}
					pending={save.isPending}
					serverErrors={serverErrors}
					onSubmit={submit}
					onCancel={() => router.push(promotionViewHref(id))}
				/>
			) : (
				<div className="flex flex-col gap-4" aria-busy="true">
					<Skeleton className="h-40 w-full rounded-xl" />
					<Skeleton className="h-72 w-full rounded-xl" />
				</div>
			)}
		</div>
	);
}
