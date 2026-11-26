import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CompanyDetailPage } from "@/features/stores/companies/pages/company-detail-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Companies.meta");
	return { title: t("detailTitle"), description: t("description") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <CompanyDetailPage companyId={id} />;
}
