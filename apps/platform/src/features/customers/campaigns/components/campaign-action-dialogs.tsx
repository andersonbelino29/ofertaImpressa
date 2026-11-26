"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@offer-hub/ui/components/dialog";
import { Input } from "@offer-hub/ui/components/input";
import { Label } from "@offer-hub/ui/components/label";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import {
	useCancelCampaign,
	useDeleteCampaign,
	useScheduleCampaign,
	useSendCampaign,
} from "../api/hooks";
import {
	formatDateTime,
	isFutureInput,
	isoToLocalInput,
	localInputToIso,
	nextSlotInput,
} from "../model/format";
import type { MessageCampaign } from "../model/types";

export type CampaignAction = {
	kind: "send" | "schedule" | "cancel" | "delete";
	campaign: MessageCampaign;
};

/** The confirmations and the schedule dialog of the list and the detail screens. */
export function CampaignActionDialogs({
	action,
	onClose,
	onDeleted,
}: {
	action: CampaignAction | null;
	onClose: () => void;
	onDeleted?: (campaign: MessageCampaign) => void;
}) {
	const t = useTranslations("MessageCampaigns");
	const showError = useApiErrorToast();
	const send = useSendCampaign();
	const cancel = useCancelCampaign();
	const remove = useDeleteCampaign();
	const campaign = action?.campaign;
	const name = campaign?.name ?? "";

	const run = async (work: () => Promise<void>) => {
		try {
			await work();
			onClose();
		} catch (error) {
			showError(error);
		}
	};

	return (
		<>
			<ConfirmDialog
				open={action?.kind === "send"}
				onOpenChange={(open) => !open && onClose()}
				title={t("confirmSend.title")}
				description={t("confirmSend.description", { name })}
				confirmLabel={t("confirmSend.confirm")}
				cancelLabel={t("confirmSend.cancel")}
				pending={send.isPending}
				onConfirm={() =>
					void run(async () => {
						const sent = await send.mutateAsync(campaign?.id ?? "");
						toast.success(t("toasts.sent", { count: sent.recipientsCount }));
					})
				}
			/>
			<ConfirmDialog
				open={action?.kind === "cancel"}
				onOpenChange={(open) => !open && onClose()}
				title={t("confirmCancel.title")}
				description={t("confirmCancel.description", { name })}
				confirmLabel={t("confirmCancel.confirm")}
				cancelLabel={t("confirmCancel.cancel")}
				variant="destructive"
				pending={cancel.isPending}
				onConfirm={() =>
					void run(async () => {
						await cancel.mutateAsync(campaign?.id ?? "");
						toast.success(t("toasts.canceled"));
					})
				}
			/>
			<ConfirmDialog
				open={action?.kind === "delete"}
				onOpenChange={(open) => !open && onClose()}
				title={t("confirmDelete.title")}
				description={t("confirmDelete.description", { name })}
				confirmLabel={t("confirmDelete.confirm")}
				cancelLabel={t("confirmDelete.cancel")}
				variant="destructive"
				pending={remove.isPending}
				onConfirm={() =>
					void run(async () => {
						if (!campaign) return;
						await remove.mutateAsync(campaign.id);
						toast.success(t("toasts.deleted"));
						onDeleted?.(campaign);
					})
				}
			/>
			<ScheduleDialog
				campaign={action?.kind === "schedule" ? (campaign ?? null) : null}
				onClose={onClose}
			/>
		</>
	);
}

/** "Agendar mensagem": date and time in Brasília, in the future. */
export function ScheduleDialog({
	campaign,
	onClose,
}: {
	campaign: MessageCampaign | null;
	onClose: () => void;
}) {
	const t = useTranslations("MessageCampaigns");
	const showError = useApiErrorToast();
	const schedule = useScheduleCampaign();
	const inputId = useId();
	const [value, setValue] = useState("");
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!campaign) return;
		setValue(isoToLocalInput(campaign.scheduledAt) || nextSlotInput());
		setError(null);
	}, [campaign]);

	const submit = async () => {
		if (!campaign) return;
		const scheduledAt = localInputToIso(value);
		if (!scheduledAt) {
			setError(t("form.validation.scheduleRequired"));
			return;
		}
		if (!isFutureInput(value)) {
			setError(t("form.validation.schedulePast"));
			return;
		}
		try {
			const saved = await schedule.mutateAsync({
				id: campaign.id,
				scheduledAt,
			});
			toast.success(
				t("toasts.scheduled", {
					date: formatDateTime(saved.scheduledAt ?? scheduledAt),
				}),
			);
			onClose();
		} catch (failure) {
			const field =
				failure instanceof ApiError
					? failure.fieldErrors().scheduledAt
					: undefined;
			if (field) setError(field.message);
			else showError(failure);
		}
	};

	return (
		<Dialog
			open={campaign !== null}
			onOpenChange={(open) => !open && onClose()}
		>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{t("scheduleDialog.title")}</DialogTitle>
					<DialogDescription>
						{t("scheduleDialog.description", { name: campaign?.name ?? "" })}
					</DialogDescription>
				</DialogHeader>
				<form
					noValidate
					className="flex flex-col gap-2"
					onSubmit={(event) => {
						event.preventDefault();
						void submit();
					}}
				>
					<Label htmlFor={inputId}>{t("scheduleDialog.label")}</Label>
					<Input
						id={inputId}
						type="datetime-local"
						value={value}
						aria-invalid={error ? true : undefined}
						aria-describedby={error ? `${inputId}-error` : undefined}
						onChange={(event) => {
							setValue(event.target.value);
							setError(null);
						}}
					/>
					{error ? (
						<p id={`${inputId}-error`} className="text-destructive text-sm">
							{error}
						</p>
					) : null}
					<DialogFooter className="mt-4">
						<Button type="button" variant="outline" onClick={onClose}>
							{t("scheduleDialog.cancel")}
						</Button>
						<Button type="submit" disabled={schedule.isPending}>
							{t("scheduleDialog.confirm")}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
