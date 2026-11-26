"use client";

import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useDeleteContact } from "../api/hooks";
import type { Contact } from "../model/types";

/** "Tem certeza que deseja excluir <nome>?" — soft delete. */
export function DeleteContactDialog({
	contact,
	onOpenChange,
	onDeleted,
}: {
	contact: Contact | null;
	onOpenChange: (open: boolean) => void;
	onDeleted?: (contact: Contact) => void;
}) {
	const t = useTranslations("Contacts.delete");
	const showError = useApiErrorToast();
	const remove = useDeleteContact();
	return (
		<ConfirmDialog
			open={contact !== null}
			onOpenChange={onOpenChange}
			title={t("question", { name: contact?.name ?? "" })}
			description={t("description")}
			confirmLabel={t("confirm")}
			cancelLabel={t("cancel")}
			variant="destructive"
			pending={remove.isPending}
			onConfirm={async () => {
				if (!contact) return;
				try {
					await remove.mutateAsync(contact.id);
					toast.success(t("deleted", { name: contact.name }));
					onDeleted?.(contact);
					onOpenChange(false);
				} catch (error) {
					showError(error);
				}
			}}
		/>
	);
}
