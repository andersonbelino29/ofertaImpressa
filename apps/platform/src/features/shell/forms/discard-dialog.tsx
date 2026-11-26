"use client";

import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { useTranslations } from "next-intl";

/** "Descartar alterações?" — the standard confirmation before leaving a dirty form. */
export function DiscardDialog({
	open,
	onOpenChange,
	onConfirm,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => void;
}) {
	const t = useTranslations("Common.discard");
	return (
		<ConfirmDialog
			open={open}
			onOpenChange={onOpenChange}
			title={t("title")}
			description={t("description")}
			confirmLabel={t("confirm")}
			cancelLabel={t("cancel")}
			variant="destructive"
			onConfirm={onConfirm}
		/>
	);
}
