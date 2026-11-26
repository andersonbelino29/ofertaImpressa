"use client";

import { useTranslations } from "next-intl";
import { useQueryState } from "nuqs";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { ForbiddenState } from "@/features/shell/states/screen-state";
import { ImportContactsForm } from "../components/import-contacts-form";

export function ContactImportPage() {
	const t = useTranslations("Contacts.import");
	const access = usePermissions();
	const [store] = useQueryState("store");
	if (!access.isLoading && !access.can("contact:create"))
		return <ForbiddenState />;
	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={t("title")}
				description={t("description")}
				current={t("title")}
			/>
			<ImportContactsForm initialStoreId={store ?? ""} />
		</div>
	);
}
