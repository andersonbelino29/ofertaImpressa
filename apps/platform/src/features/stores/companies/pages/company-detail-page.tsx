"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	DescriptionItem,
	DescriptionList,
} from "@offer-hub/ui/components/description-list";
import { FormSectionTitle } from "@offer-hub/ui/components/form-section";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { Pencil, Plus, Power, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { Panel } from "@/features/shell/forms/panel";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { Link, useRouter } from "@/i18n/navigation";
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
import { useStores } from "../../stores/api/hooks";
import { storeHref } from "../../stores/model/filters";
import { useCompany } from "../api/hooks";
import { useCompanyActions } from "../components/use-company-actions";
import { companyEditHref } from "../model/filters";

/** `/companies/[id]`: read-only view with the company's stores. */
export function CompanyDetailPage({ companyId }: { companyId: string }) {
	const t = useTranslations("Companies.detail");
	const form = useTranslations("Companies.form");
	const actionsT = useTranslations("Companies.actions");
	const statusT = useTranslations("Companies.status");
	const storeStatusT = useTranslations("Stores.status");
	const access = usePermissions();
	const router = useRouter();
	const company = useCompany(companyId);
	const stores = useStores({
		companyId,
		sort: "name:asc",
		limit: 48,
	});
	const actions = useCompanyActions({
		onDeleted: () => router.push("/companies"),
	});

	if (!access.isLoading && !access.can("company:read"))
		return <ForbiddenState />;
	if (company.error) {
		return (
			<ScreenError
				error={company.error}
				onRetry={() => void company.refetch()}
			/>
		);
	}
	const c = company.data;
	if (!c) {
		return (
			<div className="flex flex-col gap-6">
				<Skeleton className="h-16 w-full max-w-md" />
				<Skeleton className="h-64 rounded-xl" />
			</div>
		);
	}
	const canUpdate = access.can("company:update");
	const storeItems = stores.data?.items ?? [];

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={c.tradeName}
				description={c.legalName}
				current={c.tradeName}
				actions={
					<>
						{canUpdate ? (
							<Button
								variant="outline"
								disabled={actions.pending}
								onClick={() => void actions.toggleStatus(c)}
							>
								<Power data-icon="inline-start" />
								{c.status === "active"
									? actionsT("inactivate")
									: actionsT("activate")}
							</Button>
						) : null}
						{access.can("company:delete") ? (
							<Button
								variant="outline"
								className="text-destructive"
								onClick={() => actions.askDelete(c)}
							>
								<Trash2 data-icon="inline-start" />
								{actionsT("delete")}
							</Button>
						) : null}
						{canUpdate ? (
							<Button asChild>
								<Link href={companyEditHref(c.id)}>
									<Pencil data-icon="inline-start" />
									{actionsT("edit")}
								</Link>
							</Button>
						) : null}
					</>
				}
			/>

			<div className="grid min-w-0 @4xl/main:grid-cols-[minmax(0,1fr)_22rem] gap-6">
				<div className="grid min-w-0 content-start gap-6">
					<Panel>
						<div className="mb-4 flex min-w-0 items-center gap-3 border-b pb-4">
							<EntityAvatar name={c.tradeName} className="size-12" />
							<div className="min-w-0 flex-1">
								<p className="truncate font-heading font-semibold">
									{c.tradeName}
								</p>
								<p className="truncate text-muted-foreground text-xs">
									{c.legalName}
								</p>
							</div>
							<StatusBadge status={c.status} label={statusT(c.status)} />
						</div>
						<DescriptionList>
							<DescriptionItem label={form("cnpj")}>
								<span className="tabular-nums">{displayCnpj(c.cnpj)}</span>
							</DescriptionItem>
							<DescriptionItem label={form("legalName")}>
								{c.legalName}
							</DescriptionItem>
							<DescriptionItem label={form("tradeName")}>
								{c.tradeName}
							</DescriptionItem>
							<DescriptionItem label={t("createdAt")}>
								{formatDate(c.createdAt)}
							</DescriptionItem>
							<DescriptionItem label={t("updatedAt")}>
								{formatDate(c.updatedAt)}
							</DescriptionItem>
						</DescriptionList>
					</Panel>
					<Panel>
						<FormSectionTitle title={form("sections.contacts")} />
						<DescriptionList>
							<DescriptionItem label={form("email")}>
								<a
									href={`mailto:${c.email}`}
									className="text-primary underline-offset-4 hover:underline"
								>
									{c.email}
								</a>
							</DescriptionItem>
							<DescriptionItem label={form("whatsapp")}>
								<span className="tabular-nums">{displayPhone(c.whatsapp)}</span>
							</DescriptionItem>
							<DescriptionItem label={form("phone")}>
								<span className="tabular-nums">{displayPhone(c.phone)}</span>
							</DescriptionItem>
						</DescriptionList>
					</Panel>
					<Panel>
						<FormSectionTitle title={form("sections.address")} />
						<DescriptionList>
							<DescriptionItem label={t("zipCode")}>
								{displayZipCode(c.zipCode)}
							</DescriptionItem>
							<DescriptionItem label={t("address")} className="sm:col-span-2">
								{[addressLine(c), c.complement].filter(Boolean).join(" — ") ||
									"—"}
							</DescriptionItem>
							<DescriptionItem label={t("cityState")}>
								{cityState(c) ?? "—"}
							</DescriptionItem>
						</DescriptionList>
					</Panel>
				</div>

				<Panel className="content-start">
					<FormSectionTitle
						title={t("stores", { count: c.storeCount })}
						aside={
							access.can("store:create") && c.status === "active" ? (
								<Button size="sm" variant="outline" asChild>
									<Link href="/stores/new">
										<Plus data-icon="inline-start" />
										{t("newStore")}
									</Link>
								</Button>
							) : null
						}
					/>
					{stores.isPending ? (
						<div className="grid gap-2">
							<Skeleton className="h-12" />
							<Skeleton className="h-12" />
						</div>
					) : storeItems.length === 0 ? (
						<p className="text-muted-foreground text-sm">{t("noStores")}</p>
					) : (
						<ul className="grid gap-1">
							{storeItems.map((store) => (
								<li key={store.id}>
									<Link
										href={storeHref(store.id)}
										className="flex min-w-0 items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted"
									>
										<EntityAvatar
											name={store.name}
											logoUrl={store.logoUrl}
											color={store.primaryColor}
											className="size-9"
										/>
										<span className="flex min-w-0 flex-1 flex-col">
											<span className="truncate font-medium text-sm">
												{store.name}
											</span>
											<span className="truncate text-muted-foreground text-xs">
												{cityState(store) ?? "—"}
											</span>
										</span>
										<StatusBadge
											status={store.status}
											label={storeStatusT(store.status)}
										/>
									</Link>
								</li>
							))}
						</ul>
					)}
				</Panel>
			</div>
			{actions.dialog}
		</div>
	);
}
