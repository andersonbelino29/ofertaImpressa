"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { Label } from "@offer-hub/ui/components/label";
import {
	RadioGroup,
	RadioGroupItem,
} from "@offer-hub/ui/components/radio-group";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { ArrowRight, MessageCircle, RefreshCw, Unplug } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { toast } from "sonner";
import { openDApiConnect } from "@/features/shell/whatsapp/api/dapi-connect";
import {
	useDisconnectWhatsapp,
	useRefreshWhatsapp,
	useStartWhatsappConnect,
	useWhatsappStatus,
} from "@/features/shell/whatsapp/api/hooks";
import {
	WHATSAPP_MODES,
	type WhatsappMode,
} from "@/features/shell/whatsapp/model/types";
import { connectionPill } from "@/features/shell/whatsapp/model/whatsapp";
import { Link } from "@/i18n/navigation";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { SettingsCard, StatusPill } from "./settings-card";

const PILL_TONE = {
	loading: "muted",
	not_connected: "muted",
	disconnected: "muted",
	pending: "warning",
	connected: "success",
} as const;

/**
 * WhatsApp (D-API): the organization connects its own number, in the normal
 * mode or in coexistence (the WhatsApp Business app keeps working). Without
 * `messaging:read` the card only says the channel is simulated.
 */
export function WhatsappCard({
	canRead,
	canManage,
}: {
	canRead: boolean;
	canManage: boolean;
}) {
	const t = useTranslations("Settings.integrations.whatsapp");
	const id = useId();
	const showError = useApiErrorToast();
	const status = useWhatsappStatus(canRead);
	const refresh = useRefreshWhatsapp();
	const start = useStartWhatsappConnect();
	const disconnect = useDisconnectWhatsapp();
	const [mode, setMode] = useState<WhatsappMode>("normal");
	const [confirm, setConfirm] = useState(false);
	const [opening, setOpening] = useState(false);
	const pill = connectionPill(status.data, canRead && status.isPending);
	const connected = status.data?.status === "connected";
	const pending = status.data?.status === "pending";
	const configured = status.data?.configured ?? false;

	async function onConnect() {
		try {
			const session = await start.mutateAsync(mode);
			setOpening(true);
			try {
				await openDApiConnect(session);
				toast.success(t("opened"));
			} catch {
				// the popup may be closed, or never answer on mobile: the webhook decides
				toast.message(t("waiting"));
			} finally {
				setOpening(false);
			}
			await refresh();
		} catch (error) {
			showError(error);
		}
	}

	function onDisconnect() {
		disconnect.mutate(undefined, {
			onSuccess: () => {
				setConfirm(false);
				toast.success(t("disconnected"));
			},
			onError: (error) => {
				setConfirm(false);
				showError(error);
			},
		});
	}

	return (
		<SettingsCard
			icon={MessageCircle}
			title={t("title")}
			badge={
				canRead && !status.isError ? (
					<StatusPill tone={PILL_TONE[pill]}>{t(`pill.${pill}`)}</StatusPill>
				) : (
					<StatusPill>{t("pill.not_connected")}</StatusPill>
				)
			}
			description={t("description")}
		>
			{!canRead ? (
				<p className="text-muted-foreground text-sm">{t("forbidden")}</p>
			) : status.isPending ? (
				<Skeleton className="h-16 w-full" />
			) : status.isError ? (
				<p role="alert" className="font-medium text-destructive text-sm">
					{t("loadError")}
				</p>
			) : connected ? (
				<dl className="grid gap-1 text-sm">
					<div className="flex gap-2">
						<dt className="text-muted-foreground">{t("number")}</dt>
						<dd className="font-medium">{status.data?.phoneNumber ?? "—"}</dd>
					</div>
					<div className="flex gap-2">
						<dt className="text-muted-foreground">{t("modeLabel")}</dt>
						<dd className="font-medium">
							{status.data?.mode ? t(`modes.${status.data.mode}.title`) : "—"}
						</dd>
					</div>
				</dl>
			) : !configured ? (
				<p className="text-muted-foreground text-sm">{t("notConfigured")}</p>
			) : canManage ? (
				<fieldset className="grid gap-3" disabled={opening || start.isPending}>
					<legend className="sr-only">{t("modeLegend")}</legend>
					{pending ? (
						<p className="text-muted-foreground text-sm">{t("pendingHint")}</p>
					) : null}
					<RadioGroup
						value={mode}
						onValueChange={(value) => setMode(value as WhatsappMode)}
						aria-label={t("modeLegend")}
					>
						{WHATSAPP_MODES.map((option) => (
							<div
								key={option}
								className="flex items-start gap-3 rounded-lg p-3 ring-1 ring-foreground/10"
							>
								<RadioGroupItem value={option} id={`${id}-${option}`} />
								<div className="grid gap-0.5">
									<Label htmlFor={`${id}-${option}`}>
										{t(`modes.${option}.title`)}
									</Label>
									<p className="text-muted-foreground text-xs">
										{t(`modes.${option}.description`)}
									</p>
								</div>
							</div>
						))}
					</RadioGroup>
				</fieldset>
			) : (
				<p className="text-muted-foreground text-sm">{t("manageForbidden")}</p>
			)}

			<div className="mt-auto flex flex-wrap gap-2">
				{canRead && configured && !connected && canManage ? (
					<Button
						disabled={opening || start.isPending}
						onClick={() => void onConnect()}
					>
						{opening || start.isPending ? t("connecting") : t("connect")}
					</Button>
				) : null}
				{canRead && pending ? (
					<Button
						variant="outline"
						disabled={status.isFetching}
						onClick={() => void status.refetch()}
					>
						<RefreshCw
							data-icon="inline-start"
							className={status.isFetching ? "animate-spin" : undefined}
						/>
						{t("refresh")}
					</Button>
				) : null}
				{connected && canManage ? (
					<Button variant="outline" onClick={() => setConfirm(true)}>
						<Unplug data-icon="inline-start" />
						{t("disconnect")}
					</Button>
				) : null}
				<Button asChild variant="ghost">
					<Link href="/message-campaigns">
						{t("campaigns")}
						<ArrowRight data-icon="inline-end" />
					</Link>
				</Button>
			</div>
			<ConfirmDialog
				open={confirm}
				onOpenChange={setConfirm}
				title={t("confirm.title")}
				description={t("confirm.description")}
				confirmLabel={t("confirm.confirm")}
				cancelLabel={t("confirm.cancel")}
				variant="destructive"
				pending={disconnect.isPending}
				onConfirm={onDisconnect}
			/>
		</SettingsCard>
	);
}
