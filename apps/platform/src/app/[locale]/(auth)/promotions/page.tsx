import { getTranslations } from "next-intl/server";
import { PromotionsPage } from "@/features/promotions/pages/promotions-page";

export async function generateMetadata() {
	const t = await getTranslations("Promotions.list");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <PromotionsPage />;
}
