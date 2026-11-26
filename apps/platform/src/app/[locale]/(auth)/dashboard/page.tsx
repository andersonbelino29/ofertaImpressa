import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DashboardPage } from "@/features/dashboard/pages/dashboard-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Dashboard");
	return { title: t("title"), description: t("description") };
}

export default function Page() {
	return <DashboardPage />;
}
