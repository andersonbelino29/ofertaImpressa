"use client";

import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useArchiveContactList } from "../api/hooks";
import type { ContactList } from "../model/types";

/** "Excluir esta lista?" — archives it. */
export function ArchiveListDialog({
	list,
	onOpenChange,
	onArchived,
}: {
	list: ContactList | null;
	onOpenChange: (open: boolean) => void;
	onArchived?: (list: ContactList) => void;
}) {
	const t = useTranslations("Contacts.lists.detail");
	const showError = useApiErrorToast();
	const archive = useArchiveContactList();
	return (
		<ConfirmDialog
			open={list !== null}
			onOpenChange={onOpenChange}
			title={t("archiveQuestion")}
			description={t("archiveDescription", { name: list?.name ?? "" })}
			confirmLabel={t("archiveConfirm")}
			cancelLabel={t("cancel")}
			variant="destructive"
			pending={archive.isPending}
			onConfirm={async () => {
				if (!list) return;
				try {
					await archive.mutateAsync(list.id);
					toast.success(t("archived", { name: list.name }));
					onArchived?.(list);
					onOpenChange(false);
				} catch (error) {
					showError(error);
				}
			}}
		/>
	);
}
