"use client";

import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { nextStatus } from "../../shared/model/labels";
import { useChangeCompanyStatus, useDeleteCompany } from "../api/hooks";
import type { Company } from "../model/types";

type Target = Pick<Company, "id" | "tradeName">;

/** Ativar/Inativar and Excluir of a company; 409 on delete → toast with `fix`. */
export function useCompanyActions({
	onDeleted,
}: {
	onDeleted?: () => void;
} = {}) {
	const t = useTranslations("Companies.actions");
	const statusT = useTranslations("Companies.status");
	const showError = useApiErrorToast();
	const changeStatus = useChangeCompanyStatus();
	const remove = useDeleteCompany();
	const [deleting, setDeleting] = useState<Target | null>(null);

	async function toggleStatus(company: Target & Pick<Company, "status">) {
		const status = nextStatus(company.status);
		try {
			await changeStatus.mutateAsync({ id: company.id, status });
			toast.success(
				t("statusChanged", {
					name: company.tradeName,
					status: statusT(status).toLowerCase(),
				}),
			);
		} catch (error) {
			showError(error);
		}
	}

	async function confirmDelete() {
		if (!deleting) return;
		const company = deleting;
		try {
			await remove.mutateAsync(company.id);
			setDeleting(null);
			toast.success(t("deleted", { name: company.tradeName }));
			onDeleted?.();
		} catch (error) {
			setDeleting(null);
			if (error instanceof ApiError && error.status === 409) {
				toast.error(t("deleteBlocked", { name: company.tradeName }), {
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
			description={t("deleteDescription", { name: deleting?.tradeName ?? "" })}
			confirmLabel={t("deleteConfirm")}
			cancelLabel={t("deleteCancel")}
			variant="destructive"
			pending={remove.isPending}
			onConfirm={() => void confirmDelete()}
		/>
	);

	return {
		toggleStatus,
		askDelete: (company: Target) => setDeleting(company),
		dialog,
		pending: changeStatus.isPending || remove.isPending,
	};
}
