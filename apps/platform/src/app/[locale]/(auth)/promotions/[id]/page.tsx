import { getTranslations } from "next-intl/server";
import { PromotionDetailPage } from "@/features/promotions/pages/promotion-detail-page";

export async function generateMetadata() {
	const t = await getTranslations("Promotions.detail");
	return { title: t("documentTitle") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <PromotionDetailPage id={id} />;
}
