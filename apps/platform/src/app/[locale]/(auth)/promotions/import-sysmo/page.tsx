import { getTranslations } from "next-intl/server";
import { ImportSysmoPage } from "@/features/promotions/pages/import-sysmo-page";

export async function generateMetadata() {
	const t = await getTranslations("Promotions.sysmo");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <ImportSysmoPage />;
}
