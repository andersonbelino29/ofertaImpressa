"use client";

import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useDeletePromotion } from "../api/hooks";
import type { PromotionListItem } from "../model/types";

export function DeletePromotionDialog({
	promotion,
	onOpenChange,
	onDeleted,
}: {
	promotion: Pick<PromotionListItem, "id" | "name"> | null;
	onOpenChange: (open: boolean) => void;
	onDeleted?: () => void;
}) {
	const t = useTranslations("Promotions.delete");
	const toasts = useTranslations("Promotions.toasts");
	const showError = useApiErrorToast();
	const remove = useDeletePromotion();
	return (
		<ConfirmDialog
			open={promotion !== null}
			onOpenChange={onOpenChange}
			variant="destructive"
			title={t("title", { name: promotion?.name ?? "" })}
			description={t("description")}
			confirmLabel={t("confirm")}
			cancelLabel={t("cancel")}
			pending={remove.isPending}
			onConfirm={() => {
				if (!promotion) return;
				remove.mutate(promotion.id, {
					onSuccess: () => {
						toast.success(toasts("deleted"));
						onOpenChange(false);
						onDeleted?.();
					},
					onError: showError,
				});
			}}
		/>
	);
}
