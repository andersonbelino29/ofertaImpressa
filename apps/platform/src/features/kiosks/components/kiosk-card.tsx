"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@offer-hub/ui/components/collapsible";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { RowActions } from "@offer-hub/ui/components/row-actions";
import {
	BadgeCheck,
	ChevronDown,
	Clock3,
	MonitorSmartphone,
	Palette,
	Play,
	Store,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useChangeKioskStatus, useDeleteKiosk } from "../api/hooks";
import { formatDateTime, kioskActions, simulationHref } from "../model/format";
import { STATUS_BADGE } from "../model/labels";
import type { Kiosk } from "../model/types";
import { ActivateKioskDialog } from "./activate-kiosk-dialog";
import { InstallPanel } from "./install-panel";
import { KioskArt } from "./kiosk-art";

export function KioskStatusBadge({ status }: { status: Kiosk["status"] }) {
	const t = useTranslations("Kiosks.status");
	return <Badge variant={STATUS_BADGE[status]}>{t(status)}</Badge>;
}

/** Last communication of the paired device (heartbeat), apart from the status. */
export function LastSeen({ at }: { at: string | null }) {
	const t = useTranslations("Kiosks.card");
	return (
		<span className="inline-flex items-center gap-1.5 text-muted-foreground text-xs">
			<Clock3 className="size-3.5" />
			{t("lastSeen", { date: formatDateTime(at) ?? t("never") })}
		</span>
	);
}

/** One device of "Meus Totens" with its actions and the installation panel. */
export function KioskCard({
	kiosk,
	storeName,
	can,
}: {
	kiosk: Kiosk;
	storeName: string | null;
	can: (permission: string) => boolean;
}) {
	const t = useTranslations("Kiosks.card");
	const status = useTranslations("Kiosks.statusChange");
	const remove = useTranslations("Kiosks.delete");
	const install = useTranslations("Kiosks.install");
	const showError = useApiErrorToast();
	const changeStatus = useChangeKioskStatus();
	const deleteKiosk = useDeleteKiosk();
	const [dialog, setDialog] = useState<
		"activate" | "inactivate" | "delete" | null
	>(null);
	const [installOpen, setInstallOpen] = useState(false);
	const actions = kioskActions(kiosk);
	const canUpdate = can("kiosk:update");

	async function setStatus(next: "active" | "inactive") {
		try {
			await changeStatus.mutateAsync({ id: kiosk.id, status: next });
			toast.success(
				next === "active" ? status("activated") : status("inactivated"),
			);
			setDialog(null);
		} catch (error) {
			showError(error);
		}
	}

	async function onDelete() {
		try {
			await deleteKiosk.mutateAsync(kiosk.id);
			toast.success(remove("done"));
			setDialog(null);
		} catch (error) {
			showError(error);
		}
	}

	return (
		<article
			aria-label={kiosk.name}
			className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-5"
		>
			<div className="flex min-w-0 gap-4">
				<div
					className={`flex w-20 shrink-0 items-center justify-center rounded-lg py-2 sm:w-24 ${
						kiosk.status === "active" ? "bg-primary/5" : "bg-muted/60"
					}`}
				>
					<KioskArt
						active={kiosk.status === "active"}
						className="h-28 sm:h-32"
					/>
				</div>
				<div className="flex min-w-0 flex-1 flex-col gap-2">
					<div className="flex min-w-0 items-start justify-between gap-2">
						<div className="min-w-0">
							<h3 className="truncate font-heading font-semibold text-base">
								<Link href={`/kiosks/${kiosk.id}`} className="hover:underline">
									{kiosk.name}
								</Link>
							</h3>
							<p className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-sm">
								<Store className="size-3.5 shrink-0" />
								<span className="truncate">
									{storeName ?? t("unknownStore")}
								</span>
							</p>
						</div>
						<RowActions
							label={t("more")}
							actions={[
								{
									label: t("view"),
									link: <Link href={`/kiosks/${kiosk.id}`}>{t("view")}</Link>,
								},
								{
									label: t("edit"),
									hidden: !canUpdate,
									link: (
										<Link href={`/kiosks/${kiosk.id}/edit`}>{t("edit")}</Link>
									),
								},
								{
									label: t("activate"),
									hidden: !canUpdate || !actions.canActivate,
									onSelect: () => setDialog("activate"),
								},
								{
									label: t("inactivate"),
									hidden: !canUpdate || !actions.canInactivate,
									onSelect: () => setDialog("inactivate"),
								},
								{
									label: t("reactivate"),
									hidden: !canUpdate || !actions.canReactivate,
									onSelect: () => setStatus("active"),
								},
								{
									label: t("delete"),
									destructive: true,
									hidden: !can("kiosk:delete") || !actions.canDelete,
									onSelect: () => setDialog("delete"),
								},
							]}
						/>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<KioskStatusBadge status={kiosk.status} />
						<span className="font-mono text-muted-foreground text-xs">
							{kiosk.code ? t("code", { code: kiosk.code }) : t("noCode")}
						</span>
					</div>
					<LastSeen at={kiosk.lastSeenAt} />
					<p className="text-muted-foreground text-xs">
						{kiosk.printerModel} · {t("paper", { width: kiosk.paperWidth })}
					</p>
				</div>
			</div>

			<div className="flex flex-wrap gap-2">
				{actions.canActivate && canUpdate ? (
					<Button size="sm" onClick={() => setDialog("activate")}>
						<BadgeCheck />
						{t("activate")}
					</Button>
				) : null}
				<Button size="sm" variant="outline" asChild>
					<Link href={`/kiosks/${kiosk.id}/layout`}>
						<Palette />
						{t("configureLayout")}
					</Link>
				</Button>
				<Button size="sm" variant="outline" asChild>
					<Link href={simulationHref(kiosk.storeId, kiosk.id)}>
						<Play />
						{t("simulate")}
					</Link>
				</Button>
			</div>

			<Collapsible open={installOpen} onOpenChange={setInstallOpen}>
				<CollapsibleTrigger asChild>
					<Button
						variant="ghost"
						size="sm"
						className="w-full justify-between px-2 text-muted-foreground"
					>
						<span className="inline-flex items-center gap-2">
							<MonitorSmartphone />
							{install("title")}
						</span>
						<ChevronDown
							className={installOpen ? "rotate-180 transition" : "transition"}
						/>
					</Button>
				</CollapsibleTrigger>
				<CollapsibleContent>
					{installOpen ? (
						<InstallPanel
							kiosk={kiosk}
							canManage={canUpdate}
							className="mt-2"
						/>
					) : null}
				</CollapsibleContent>
			</Collapsible>

			<ActivateKioskDialog
				kiosk={kiosk}
				open={dialog === "activate"}
				onOpenChange={(open) => setDialog(open ? "activate" : null)}
			/>
			<ConfirmDialog
				open={dialog === "inactivate"}
				onOpenChange={(open) => setDialog(open ? "inactivate" : null)}
				title={status("inactivateTitle", { name: kiosk.name })}
				description={status("inactivateDescription")}
				confirmLabel={status("confirm")}
				cancelLabel={status("cancel")}
				variant="destructive"
				pending={changeStatus.isPending}
				onConfirm={() => setStatus("inactive")}
			/>
			<ConfirmDialog
				open={dialog === "delete"}
				onOpenChange={(open) => setDialog(open ? "delete" : null)}
				title={remove("title", { name: kiosk.name })}
				description={remove("description")}
				confirmLabel={remove("confirm")}
				cancelLabel={remove("cancel")}
				variant="destructive"
				pending={deleteKiosk.isPending}
				onConfirm={onDelete}
			/>
		</article>
	);
}
