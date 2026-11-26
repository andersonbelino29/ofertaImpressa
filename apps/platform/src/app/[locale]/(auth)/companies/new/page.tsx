import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CompanyFormPage } from "@/features/stores/companies/pages/company-form-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Companies.meta");
	return { title: t("newTitle"), description: t("description") };
}

export default function Page() {
	return <CompanyFormPage />;
}
