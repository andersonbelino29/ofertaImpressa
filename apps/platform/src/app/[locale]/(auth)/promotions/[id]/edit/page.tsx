import { getTranslations } from "next-intl/server";
import { EditPromotionPage } from "@/features/promotions/pages/edit-promotion-page";

export async function generateMetadata() {
	const t = await getTranslations("Promotions.edit");
	return { title: t("documentTitle") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <EditPromotionPage id={id} />;
}
