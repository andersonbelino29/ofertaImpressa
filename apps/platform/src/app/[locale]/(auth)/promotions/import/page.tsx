import { getTranslations } from "next-intl/server";
import { ImportSpreadsheetPage } from "@/features/promotions/pages/import-spreadsheet-page";

export async function generateMetadata() {
	const t = await getTranslations("Promotions.import");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <ImportSpreadsheetPage />;
}
