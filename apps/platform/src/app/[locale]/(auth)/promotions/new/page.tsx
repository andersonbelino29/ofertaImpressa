import { getTranslations } from "next-intl/server";
import { NewPromotionPage } from "@/features/promotions/pages/new-promotion-page";

export async function generateMetadata() {
	const t = await getTranslations("Promotions.new");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <NewPromotionPage />;
}
