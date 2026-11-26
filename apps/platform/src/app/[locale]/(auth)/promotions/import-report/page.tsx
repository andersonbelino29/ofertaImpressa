import { getTranslations } from "next-intl/server";
import { ImportReportPage } from "@/features/promotions/pages/import-report-page";

export async function generateMetadata() {
	const t = await getTranslations("Promotions.report");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <ImportReportPage />;
}
