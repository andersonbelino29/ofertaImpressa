import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CompaniesPage } from "@/features/stores/companies/pages/companies-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Companies.meta");
	return { title: t("title"), description: t("description") };
}

export default function Page() {
	return <CompaniesPage />;
}
