"use client";

import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { nextStatus } from "../../shared/model/labels";
import { useChangeStoreStatus, useDeleteStore } from "../api/hooks";
import type { Store } from "../model/types";

/**
 * Ativar/Inativar and Excluir of a store (list rows and detail header).
 * A 409 on delete (history) becomes a toast with the server's `fix`.
 */
export function useStoreActions({
	onDeleted,
}: {
	onDeleted?: () => void;
} = {}) {
	const t = useTranslations("Stores.actions");
	const statusT = useTranslations("Stores.status");
	const showError = useApiErrorToast();
	const changeStatus = useChangeStoreStatus();
	const remove = useDeleteStore();
	const [deleting, setDeleting] = useState<Pick<Store, "id" | "name"> | null>(
		null,
	);

	async function toggleStatus(store: Pick<Store, "id" | "name" | "status">) {
		const status = nextStatus(store.status);
		try {
			await changeStatus.mutateAsync({ id: store.id, status });
			toast.success(
				t("statusChanged", {
					name: store.name,
					status: statusT(status).toLowerCase(),
				}),
			);
		} catch (error) {
			showError(error);
		}
	}

	async function confirmDelete() {
		if (!deleting) return;
		const store = deleting;
		try {
			await remove.mutateAsync(store.id);
			setDeleting(null);
			toast.success(t("deleted", { name: store.name }));
			onDeleted?.();
		} catch (error) {
			setDeleting(null);
			if (error instanceof ApiError && error.status === 409) {
				toast.error(t("deleteBlocked", { name: store.name }), {
					description: error.fix ?? t("deleteBlockedFix"),
				});
				return;
			}
			showError(error);
		}
	}

	const dialog = (
		<ConfirmDialog
			open={deleting !== null}
			onOpenChange={(open) => {
				if (!open) setDeleting(null);
			}}
			title={t("deleteTitle")}
			description={t("deleteDescription", { name: deleting?.name ?? "" })}
			confirmLabel={t("deleteConfirm")}
			cancelLabel={t("deleteCancel")}
			variant="destructive"
			pending={remove.isPending}
			onConfirm={() => void confirmDelete()}
		/>
	);

	return {
		toggleStatus,
		askDelete: (store: Pick<Store, "id" | "name">) => setDeleting(store),
		dialog,
		pending: changeStatus.isPending || remove.isPending,
	};
}
