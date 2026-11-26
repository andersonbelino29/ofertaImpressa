"use client";

import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { useCompany } from "../api/hooks";
import { CompanyForm } from "../components/company-form";
import { companyToForm, emptyCompanyForm } from "../model/company-form";

/** `/companies/new` and `/companies/[id]/edit`. */
export function CompanyFormPage({ companyId }: { companyId?: string }) {
	const t = useTranslations("Companies.form");
	const permissions = usePermissions();
	const company = useCompany(companyId);
	const permission = companyId ? "company:update" : "company:create";

	const header = (
		<PageHeader
			title={companyId ? t("editTitle") : t("newTitle")}
			description={companyId ? t("editDescription") : t("newDescription")}
			current={company.data?.tradeName}
		/>
	);

	if (!permissions.isLoading && !permissions.can(permission)) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<ForbiddenState />
			</div>
		);
	}
	if (companyId && company.error) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<ScreenError
					error={company.error}
					onRetry={() => void company.refetch()}
				/>
			</div>
		);
	}
	return (
		<div className="flex min-w-0 flex-col gap-6">
			{header}
			{!companyId || company.data ? (
				<CompanyForm
					companyId={companyId}
					defaultValues={
						company.data ? companyToForm(company.data) : emptyCompanyForm()
					}
				/>
			) : (
				<div className="grid gap-6">
					<Skeleton className="h-48 rounded-xl" />
					<Skeleton className="h-32 rounded-xl" />
					<Skeleton className="h-56 rounded-xl" />
				</div>
			)}
		</div>
	);
}
