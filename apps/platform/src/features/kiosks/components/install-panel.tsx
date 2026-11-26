"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { Input } from "@offer-hub/ui/components/input";
import { cn } from "@offer-hub/ui/lib/utils";
import { Copy, KeyRound, MonitorSmartphone, Unplug } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import {
	useGeneratePairingCode,
	useInstallation,
	useReleaseInstallation,
} from "../api/hooks";
import { formatDateTime, formatTime } from "../model/format";
import type { Kiosk, PairingCode } from "../model/types";

/**
 * "Instalar no equipamento": temporary installation code (10 min, one device
 * per Totem) and "Liberar para troca de equipamento".
 */
export function InstallPanel({
	kiosk,
	canManage,
	className,
}: {
	kiosk: Pick<Kiosk, "id" | "status">;
	canManage: boolean;
	className?: string;
}) {
	const t = useTranslations("Kiosks.install");
	const showError = useApiErrorToast();
	const active = kiosk.status === "active";
	const installation = useInstallation(kiosk.id);
	const generate = useGeneratePairingCode();
	const release = useReleaseInstallation();
	const [pairing, setPairing] = useState<PairingCode | null>(null);
	const [confirmRelease, setConfirmRelease] = useState(false);

	async function onGenerate() {
		try {
			setPairing(await generate.mutateAsync(kiosk.id));
		} catch (error) {
			showError(error);
		}
	}

	async function onCopy() {
		if (!pairing) return;
		try {
			await navigator.clipboard.writeText(pairing.code);
			toast.success(t("copied"));
		} catch {
			toast.error(t("copyFailed"));
		}
	}

	async function onRelease() {
		try {
			await release.mutateAsync(kiosk.id);
			setConfirmRelease(false);
			setPairing(null);
			await installation.refetch();
			toast.success(t("released"));
		} catch (error) {
			showError(error);
		}
	}

	const linked = installation.data;
	return (
		<section
			aria-label={t("title")}
			className={cn(
				"grid gap-3 rounded-lg bg-muted/40 p-3 text-sm sm:p-4",
				className,
			)}
		>
			<div className="flex items-start gap-2.5">
				<MonitorSmartphone className="mt-0.5 size-4 shrink-0 text-primary" />
				<div className="min-w-0">
					<h4 className="font-medium">{t("title")}</h4>
					<p className="text-muted-foreground text-xs leading-relaxed">
						{t("description")}
					</p>
				</div>
			</div>

			<p className="text-xs" data-testid="installation-state">
				{linked ? (
					<span className="font-medium text-primary">
						{t("linked", { date: formatDateTime(linked.activatedAt) ?? "" })}
						{linked.appVersion
							? ` · ${t("version", { version: linked.appVersion })}`
							: ""}
					</span>
				) : (
					<span className="text-muted-foreground">{t("notLinked")}</span>
				)}
			</p>

			{pairing ? (
				<div className="grid gap-2">
					<label
						className="text-muted-foreground text-xs"
						htmlFor={`pairing-${kiosk.id}`}
					>
						{t("codeLabel")}
					</label>
					<div className="flex min-w-0 gap-2">
						<Input
							id={`pairing-${kiosk.id}`}
							readOnly
							value={pairing.code}
							onFocus={(event) => event.currentTarget.select()}
							className="min-w-0 font-mono text-xs tracking-wider"
						/>
						<Button
							variant="outline"
							size="icon"
							onClick={onCopy}
							aria-label={t("copy")}
						>
							<Copy />
						</Button>
					</div>
					<p className="text-muted-foreground text-xs">
						{t("validUntil", { time: formatTime(pairing.expiresAt) })}
					</p>
				</div>
			) : null}

			{canManage ? (
				<div className="flex flex-wrap gap-2">
					{active ? (
						<Button
							size="sm"
							onClick={onGenerate}
							disabled={generate.isPending}
						>
							<KeyRound />
							{generate.isPending
								? t("generating")
								: pairing
									? t("regenerate")
									: t("generate")}
						</Button>
					) : (
						<p className="text-muted-foreground text-xs">
							{t("requiresActive")}
						</p>
					)}
					{linked ? (
						<Button
							size="sm"
							variant="outline"
							onClick={() => setConfirmRelease(true)}
						>
							<Unplug />
							{t("release")}
						</Button>
					) : null}
				</div>
			) : null}

			<ConfirmDialog
				open={confirmRelease}
				onOpenChange={setConfirmRelease}
				title={t("releaseTitle")}
				description={t("releaseDescription")}
				confirmLabel={t("releaseConfirm")}
				cancelLabel={t("releaseCancel")}
				variant="destructive"
				pending={release.isPending}
				onConfirm={onRelease}
			/>
		</section>
	);
}
