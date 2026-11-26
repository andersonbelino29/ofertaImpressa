"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	DescriptionItem,
	DescriptionList,
} from "@offer-hub/ui/components/description-list";
import { FormSectionTitle } from "@offer-hub/ui/components/form-section";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { cn } from "@offer-hub/ui/lib/utils";
import { Pencil, Power, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { Panel } from "@/features/shell/forms/panel";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { Link, useRouter } from "@/i18n/navigation";
import { companyHref } from "../../companies/model/filters";
import { EntityAvatar } from "../../shared/components/entity-avatar";
import { StatusBadge } from "../../shared/components/status-badge";
import {
	addressLine,
	cityState,
	displayCnpj,
	displayPhone,
	displayZipCode,
	formatDate,
} from "../../shared/model/br-format";
import { useStore } from "../api/hooks";
import { TotemPreview } from "../components/totem-preview";
import { useStoreActions } from "../components/use-store-actions";
import { storeEditHref } from "../model/filters";
import { weekOf } from "../model/opening-hours";

function Swatch({ color }: { color: string }) {
	return (
		<span className="inline-flex items-center gap-2 font-mono uppercase">
			<span
				className="size-4 rounded ring-1 ring-foreground/15"
				style={{ backgroundColor: color }}
			/>
			{color}
		</span>
	);
}

/** `/stores/[id]`: read-only view of a store. */
export function StoreDetailPage({ storeId }: { storeId: string }) {
	const t = useTranslations("Stores.detail");
	const form = useTranslations("Stores.form");
	const actionsT = useTranslations("Stores.actions");
	const statusT = useTranslations("Stores.status");
	const weekdays = useTranslations("Stores.weekdays");
	const access = usePermissions();
	const router = useRouter();
	const store = useStore(storeId);
	const actions = useStoreActions({ onDeleted: () => router.push("/stores") });

	if (!access.isLoading && !access.can("store:read")) return <ForbiddenState />;
	if (store.error) {
		return (
			<ScreenError error={store.error} onRetry={() => void store.refetch()} />
		);
	}
	const s = store.data;
	if (!s) {
		return (
			<div className="flex flex-col gap-6">
				<Skeleton className="h-16 w-full max-w-md" />
				<div className="grid @4xl/main:grid-cols-[minmax(0,1fr)_20rem] gap-6">
					<Skeleton className="h-80 rounded-xl" />
					<Skeleton className="h-80 rounded-xl" />
				</div>
			</div>
		);
	}

	const canUpdate = access.can("store:update");
	const hours = weekOf(s.openingHours);

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={s.name}
				description={addressLine(s) ?? t("noAddress")}
				current={s.name}
				actions={
					<>
						{canUpdate ? (
							<Button
								variant="outline"
								disabled={actions.pending}
								onClick={() => void actions.toggleStatus(s)}
							>
								<Power data-icon="inline-start" />
								{s.status === "active"
									? actionsT("inactivate")
									: actionsT("activate")}
							</Button>
						) : null}
						{access.can("store:delete") ? (
							<Button
								variant="outline"
								className="text-destructive"
								onClick={() => actions.askDelete(s)}
							>
								<Trash2 data-icon="inline-start" />
								{actionsT("delete")}
							</Button>
						) : null}
						{canUpdate ? (
							<Button asChild>
								<Link href={storeEditHref(s.id)}>
									<Pencil data-icon="inline-start" />
									{actionsT("edit")}
								</Link>
							</Button>
						) : null}
					</>
				}
			/>

			<div className="grid min-w-0 @4xl/main:grid-cols-[minmax(0,1fr)_20rem] gap-6">
				<div className="grid min-w-0 content-start gap-6">
					<Panel>
						<div className="mb-4 flex min-w-0 items-center gap-3 border-b pb-4">
							<EntityAvatar
								name={s.name}
								logoUrl={s.logoUrl}
								color={s.primaryColor}
								className="size-12"
							/>
							<div className="min-w-0 flex-1">
								<p className="truncate font-heading font-semibold">{s.name}</p>
								<p className="truncate text-muted-foreground text-xs">
									{s.legalName ?? "—"}
								</p>
							</div>
							<StatusBadge status={s.status} label={statusT(s.status)} />
						</div>
						<DescriptionList>
							<DescriptionItem label={form("company")}>
								<Link
									href={companyHref(s.companyId)}
									className="text-primary underline-offset-4 hover:underline"
								>
									{s.companyName ?? "—"}
								</Link>
							</DescriptionItem>
							<DescriptionItem label={form("legalName")}>
								{s.legalName ?? "—"}
							</DescriptionItem>
							<DescriptionItem label={form("name")}>{s.name}</DescriptionItem>
							<DescriptionItem label={form("cnpj")}>
								<span className="tabular-nums">{displayCnpj(s.cnpj)}</span>
							</DescriptionItem>
							<DescriptionItem label={t("createdAt")}>
								{formatDate(s.createdAt)}
							</DescriptionItem>
							<DescriptionItem label={t("updatedAt")}>
								{formatDate(s.updatedAt)}
							</DescriptionItem>
						</DescriptionList>
					</Panel>

					<Panel>
						<FormSectionTitle title={form("sections.contacts")} />
						<DescriptionList>
							<DescriptionItem label={form("phone")}>
								<span className="tabular-nums">{displayPhone(s.phone)}</span>
							</DescriptionItem>
							<DescriptionItem label={form("whatsapp")}>
								<span className="tabular-nums">{displayPhone(s.whatsapp)}</span>
							</DescriptionItem>
						</DescriptionList>
					</Panel>

					<Panel>
						<FormSectionTitle title={form("sections.address")} />
						<DescriptionList>
							<DescriptionItem label={t("zipCode")}>
								{displayZipCode(s.zipCode)}
							</DescriptionItem>
							<DescriptionItem label={t("address")} className="sm:col-span-2">
								{[addressLine(s), s.complement].filter(Boolean).join(" — ") ||
									"—"}
							</DescriptionItem>
							<DescriptionItem label={t("cityState")}>
								{cityState(s) ?? "—"}
							</DescriptionItem>
						</DescriptionList>
					</Panel>

					<Panel>
						<FormSectionTitle title={form("sections.hours")} />
						<table className="w-full text-sm">
							<caption className="sr-only">{form("sections.hours")}</caption>
							<tbody className="divide-y">
								{hours.map((day) => (
									<tr key={day.weekday}>
										<th scope="row" className="py-2 text-start font-medium">
											{weekdays(String(day.weekday))}
										</th>
										<td
											className={cn(
												"py-2 text-end tabular-nums",
												!day.open && "text-muted-foreground",
											)}
										>
											{day.open
												? t("hoursRange", { from: day.from, to: day.to })
												: form("hours.closed")}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</Panel>
				</div>

				<Panel className="content-start">
					<FormSectionTitle title={form("sections.brand")} />
					<DescriptionList className="mb-6 sm:grid-cols-2 lg:grid-cols-2">
						<DescriptionItem label={form("primaryColor")}>
							<Swatch color={s.primaryColor} />
						</DescriptionItem>
						<DescriptionItem label={form("secondaryColor")}>
							<Swatch color={s.secondaryColor} />
						</DescriptionItem>
						<DescriptionItem label={form("logo.label")} className="col-span-2">
							{s.logoUrl ? form("logo.custom") : form("logo.default")}
						</DescriptionItem>
					</DescriptionList>
					<TotemPreview
						name={s.name}
						logoUrl={s.logoUrl}
						primaryColor={s.primaryColor}
						secondaryColor={s.secondaryColor}
						title={form("previewTitle")}
						button={form("previewButton")}
						caption={form("previewCaption")}
					/>
				</Panel>
			</div>
			{actions.dialog}
		</div>
	);
}
