"use client";

import { Button } from "@offer-hub/ui/components/button";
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
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useEnablePromotion } from "../api/hooks";
import { todayInBrazil } from "../model/format";
import type { PromotionListItem } from "../model/types";

/** "Reativar oferta": new vigência (default today) then enable. */
export function ReactivateDialog({
	promotion,
	onOpenChange,
}: {
	promotion: Pick<PromotionListItem, "id" | "name"> | null;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("Promotions.reactivate");
	const toasts = useTranslations("Promotions.toasts");
	const showError = useApiErrorToast();
	const enable = useEnablePromotion();
	const id = useId();
	const [startsOn, setStartsOn] = useState("");
	const [endsOn, setEndsOn] = useState("");
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!promotion) return;
		const today = todayInBrazil();
		setStartsOn(today);
		setEndsOn(today);
		setError(null);
	}, [promotion]);

	const submit = () => {
		if (!promotion) return;
		if (!startsOn || !endsOn) return setError(t("required"));
		if (endsOn < startsOn) return setError(t("endBeforeStart"));
		setError(null);
		enable.mutate(
			{ id: promotion.id, startsOn, endsOn },
			{
				onSuccess: () => {
					toast.success(toasts("enabled"));
					onOpenChange(false);
				},
				onError: showError,
			},
		);
	};

	return (
		<Dialog open={promotion !== null} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{t("title")}</DialogTitle>
					<DialogDescription>
						{t.rich("description", {
							name: promotion?.name ?? "",
							b: (chunks) => (
								<strong className="text-foreground">{chunks}</strong>
							),
						})}
					</DialogDescription>
				</DialogHeader>
				<div className="grid gap-3 sm:grid-cols-2">
					<div className="grid gap-1.5">
						<Label htmlFor={`${id}-start`}>{t("startsOn")}</Label>
						<Input
							id={`${id}-start`}
							type="date"
							value={startsOn}
							onChange={(event) => setStartsOn(event.target.value)}
						/>
					</div>
					<div className="grid gap-1.5">
						<Label htmlFor={`${id}-end`}>{t("endsOn")}</Label>
						<Input
							id={`${id}-end`}
							type="date"
							min={startsOn || undefined}
							value={endsOn}
							aria-invalid={error ? true : undefined}
							onChange={(event) => setEndsOn(event.target.value)}
						/>
					</div>
				</div>
				{error ? (
					<p role="alert" className="text-destructive text-sm">
						{error}
					</p>
				) : null}
				<DialogFooter>
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={enable.isPending}
					>
						{t("cancel")}
					</Button>
					<Button onClick={submit} disabled={enable.isPending}>
						{t("confirm")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
