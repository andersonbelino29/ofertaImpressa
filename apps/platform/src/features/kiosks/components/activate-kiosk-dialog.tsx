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
import {
	RadioGroup,
	RadioGroupItem,
} from "@offer-hub/ui/components/radio-group";
import { cn } from "@offer-hub/ui/lib/utils";
import { CreditCard, FlaskConical, QrCode, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useActivateKiosk } from "../api/hooks";
import { LICENSE_PLANS, PAYMENT_METHODS } from "../model/labels";
import type { Kiosk, LicensePlan, PaymentMethod } from "../model/types";

const PAYMENT_ICON = {
	pix: QrCode,
	credit_card: CreditCard,
	debit_card: Wallet,
};

function Choice({
	value,
	label,
	icon: Icon,
	selected,
}: {
	value: string;
	label: string;
	icon?: typeof QrCode;
	selected: boolean;
}) {
	const id = `activation-${value}`;
	return (
		<label
			htmlFor={id}
			className={cn(
				"flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm ring-1 ring-foreground/10 transition hover:bg-muted/60",
				selected && "bg-primary/5 font-medium ring-2 ring-primary",
			)}
		>
			<RadioGroupItem id={id} value={value} />
			{Icon ? <Icon className="size-4 text-muted-foreground" /> : null}
			{label}
		</label>
	);
}

/** "Ativar Totem": homologation license (plan + payment), no real charge. */
export function ActivateKioskDialog({
	kiosk,
	open,
	onOpenChange,
}: {
	kiosk: Pick<Kiosk, "id" | "name">;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("Kiosks.activation");
	const plans = useTranslations("Kiosks.plans");
	const payments = useTranslations("Kiosks.payments");
	const showError = useApiErrorToast();
	const activate = useActivateKiosk();
	const [plan, setPlan] = useState<LicensePlan>("monthly");
	const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");

	async function confirm() {
		try {
			const active = await activate.mutateAsync({
				id: kiosk.id,
				plan,
				paymentMethod,
			});
			toast.success(t("done", { code: active.code ?? "" }));
			onOpenChange(false);
		} catch (error) {
			showError(error);
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{t("title")}</DialogTitle>
					<DialogDescription>
						{t("description", { name: kiosk.name })}
					</DialogDescription>
				</DialogHeader>
				<p className="flex items-start gap-2 rounded-lg bg-chart-3/15 px-3 py-2.5 font-semibold text-xs leading-relaxed">
					<FlaskConical className="mt-0.5 size-4 shrink-0" />
					{t("warning")}
				</p>
				<fieldset className="grid gap-2">
					<legend className="mb-2 text-muted-foreground text-sm">
						{t("plan")}
					</legend>
					<RadioGroup
						value={plan}
						onValueChange={(value) => setPlan(value as LicensePlan)}
						className="grid-cols-1 sm:grid-cols-2"
						aria-label={t("plan")}
					>
						{LICENSE_PLANS.map((value) => (
							<Choice
								key={value}
								value={value}
								label={plans(value)}
								selected={plan === value}
							/>
						))}
					</RadioGroup>
				</fieldset>
				<fieldset className="grid gap-2">
					<legend className="mb-2 text-muted-foreground text-sm">
						{t("payment")}
					</legend>
					<RadioGroup
						value={paymentMethod}
						onValueChange={(value) => setPaymentMethod(value as PaymentMethod)}
						className="grid-cols-1 sm:grid-cols-3"
						aria-label={t("payment")}
					>
						{PAYMENT_METHODS.map((value) => (
							<Choice
								key={value}
								value={value}
								label={payments(value)}
								icon={PAYMENT_ICON[value]}
								selected={paymentMethod === value}
							/>
						))}
					</RadioGroup>
				</fieldset>
				<p className="text-muted-foreground text-xs">{t("note")}</p>
				<DialogFooter className="gap-2">
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={activate.isPending}
					>
						{t("cancel")}
					</Button>
					<Button onClick={confirm} disabled={activate.isPending}>
						{activate.isPending ? t("confirming") : t("confirm")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
