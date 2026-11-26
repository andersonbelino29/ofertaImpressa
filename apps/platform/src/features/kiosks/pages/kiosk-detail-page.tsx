"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import {
	DescriptionItem,
	DescriptionList,
} from "@offer-hub/ui/components/description-list";
import { FormSectionTitle } from "@offer-hub/ui/components/form-section";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import {
	ArrowLeft,
	BadgeCheck,
	Palette,
	Pencil,
	Play,
	Power,
	PowerOff,
	Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { Panel } from "@/features/shell/forms/panel";
import { PageHeader } from "@/features/shell/page-header";
import { ScreenError } from "@/features/shell/states/screen-state";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link, useRouter } from "@/i18n/navigation";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useChangeKioskStatus, useDeleteKiosk, useKiosk } from "../api/hooks";
import { ActivateKioskDialog } from "../components/activate-kiosk-dialog";
import { InstallPanel } from "../components/install-panel";
import { KioskArt } from "../components/kiosk-art";
import { KioskStatusBadge, LastSeen } from "../components/kiosk-card";
import {
	formatDateTime,
	formatInches,
	kioskActions,
	simulationHref,
} from "../model/format";

/** `/kiosks/[id]`: read-only, actions in the header. */
export function KioskDetailPage({ kioskId }: { kioskId: string }) {
	const t = useTranslations("Kiosks.detail");
	const card = useTranslations("Kiosks.card");
	const statusT = useTranslations("Kiosks.statusChange");
	const remove = useTranslations("Kiosks.delete");
	const plans = useTranslations("Kiosks.plans");
	const payments = useTranslations("Kiosks.payments");
	const orientations = useTranslations("Kiosks.orientations");
	const { can } = usePermissions();
	const router = useRouter();
	const showError = useApiErrorToast();
	const kiosk = useKiosk(kioskId);
	const stores = useStoreOptions();
	const changeStatus = useChangeKioskStatus();
	const deleteKiosk = useDeleteKiosk();
	const [dialog, setDialog] = useState<
		"activate" | "inactivate" | "delete" | null
	>(null);

	if (kiosk.isError) {
		return (
			<ScreenError error={kiosk.error} onRetry={() => void kiosk.refetch()} />
		);
	}
	if (!kiosk.data) {
		return (
			<div className="flex flex-col gap-6">
				<Skeleton className="h-12 w-72" />
				<Skeleton className="h-64 rounded-xl" />
			</div>
		);
	}
	const data = kiosk.data;
	const actions = kioskActions(data);
	const canUpdate = can("kiosk:update");
	const storeName = stores.data?.find((s) => s.id === data.storeId)?.name;

	async function setStatus(status: "active" | "inactive") {
		try {
			await changeStatus.mutateAsync({ id: kioskId, status });
			toast.success(
				status === "active" ? statusT("activated") : statusT("inactivated"),
			);
			setDialog(null);
		} catch (error) {
			showError(error);
		}
	}

	async function onDelete() {
		try {
			await deleteKiosk.mutateAsync(kioskId);
			toast.success(remove("done"));
			router.push("/kiosks");
		} catch (error) {
			showError(error);
		}
	}

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={data.name}
				description={storeName ?? undefined}
				current={data.name}
				actions={
					<>
						<Button variant="ghost" asChild>
							<Link href="/kiosks">
								<ArrowLeft />
								{t("back")}
							</Link>
						</Button>
						<Button variant="outline" asChild>
							<Link href={simulationHref(data.storeId, data.id)}>
								<Play />
								{card("simulate")}
							</Link>
						</Button>
						{canUpdate ? (
							<>
								<Button variant="outline" asChild>
									<Link href={`/kiosks/${data.id}/layout`}>
										<Palette />
										{card("configureLayout")}
									</Link>
								</Button>
								<Button variant="outline" asChild>
									<Link href={`/kiosks/${data.id}/edit`}>
										<Pencil />
										{card("edit")}
									</Link>
								</Button>
							</>
						) : null}
						{canUpdate && actions.canActivate ? (
							<Button onClick={() => setDialog("activate")}>
								<BadgeCheck />
								{card("activate")}
							</Button>
						) : null}
						{canUpdate && actions.canInactivate ? (
							<Button variant="outline" onClick={() => setDialog("inactivate")}>
								<PowerOff />
								{card("inactivate")}
							</Button>
						) : null}
						{canUpdate && actions.canReactivate ? (
							<Button
								onClick={() => setStatus("active")}
								disabled={changeStatus.isPending}
							>
								<Power />
								{card("reactivate")}
							</Button>
						) : null}
						{can("kiosk:delete") && actions.canDelete ? (
							<Button variant="destructive" onClick={() => setDialog("delete")}>
								<Trash2 />
								{card("delete")}
							</Button>
						) : null}
					</>
				}
			/>

			<div className="grid min-w-0 @4xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6">
				<Panel>
					<FormSectionTitle
						title={t("device")}
						aside={<KioskStatusBadge status={data.status} />}
					/>
					<div className="flex min-w-0 flex-col gap-6 sm:flex-row">
						<div
							className={`flex shrink-0 items-center justify-center rounded-xl px-6 py-4 ${
								data.status === "active" ? "bg-primary/5" : "bg-muted/60"
							}`}
						>
							<KioskArt active={data.status === "active"} className="h-40" />
						</div>
						<DescriptionList className="flex-1 lg:grid-cols-2">
							<DescriptionItem label={t("fields.store")}>
								{storeName ?? card("unknownStore")}
							</DescriptionItem>
							<DescriptionItem label={t("fields.code")}>
								<span className="font-mono">{data.code ?? card("noCode")}</span>
							</DescriptionItem>
							<DescriptionItem label={t("fields.printer")}>
								{data.printerModel}
							</DescriptionItem>
							<DescriptionItem label={t("fields.paper")}>
								{card("paper", { width: data.paperWidth })}
							</DescriptionItem>
							<DescriptionItem label={t("fields.screen")}>
								{formatInches(data.screenInches)}
							</DescriptionItem>
							<DescriptionItem label={t("fields.orientation")}>
								{orientations(data.orientation)}
							</DescriptionItem>
							<DescriptionItem label={t("fields.lastSeen")}>
								<LastSeen at={data.lastSeenAt} />
							</DescriptionItem>
							<DescriptionItem label={t("fields.createdAt")}>
								{formatDateTime(data.createdAt)}
							</DescriptionItem>
						</DescriptionList>
					</div>
				</Panel>
				<div className="flex min-w-0 flex-col gap-6">
					<Panel>
						<FormSectionTitle title={t("license")} />
						{data.licensePlan ? (
							<DescriptionList className="sm:grid-cols-2 lg:grid-cols-2">
								<DescriptionItem label={t("fields.plan")}>
									{plans(data.licensePlan)}
								</DescriptionItem>
								<DescriptionItem label={t("fields.payment")}>
									{data.paymentMethod ? payments(data.paymentMethod) : null}
								</DescriptionItem>
								<DescriptionItem
									label={t("fields.activatedAt")}
									className="sm:col-span-2"
								>
									{formatDateTime(data.activatedAt)}
								</DescriptionItem>
							</DescriptionList>
						) : (
							<p className="text-muted-foreground text-sm">{t("noLicense")}</p>
						)}
					</Panel>
					<InstallPanel
						kiosk={data}
						canManage={canUpdate}
						className="bg-card ring-1 ring-foreground/10"
					/>
				</div>
			</div>

			<ActivateKioskDialog
				kiosk={data}
				open={dialog === "activate"}
				onOpenChange={(open) => setDialog(open ? "activate" : null)}
			/>
			<ConfirmDialog
				open={dialog === "inactivate"}
				onOpenChange={(open) => setDialog(open ? "inactivate" : null)}
				title={statusT("inactivateTitle", { name: data.name })}
				description={statusT("inactivateDescription")}
				confirmLabel={statusT("confirm")}
				cancelLabel={statusT("cancel")}
				variant="destructive"
				pending={changeStatus.isPending}
				onConfirm={() => setStatus("inactive")}
			/>
			<ConfirmDialog
				open={dialog === "delete"}
				onOpenChange={(open) => setDialog(open ? "delete" : null)}
				title={remove("title", { name: data.name })}
				description={remove("description")}
				confirmLabel={remove("confirm")}
				cancelLabel={remove("cancel")}
				variant="destructive"
				pending={deleteKiosk.isPending}
				onConfirm={onDelete}
			/>
		</div>
	);
}
