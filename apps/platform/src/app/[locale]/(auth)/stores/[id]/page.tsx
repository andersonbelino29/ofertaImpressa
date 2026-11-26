import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { StoreDetailPage } from "@/features/stores/stores/pages/store-detail-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Stores.meta");
	return { title: t("detailTitle"), description: t("description") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <StoreDetailPage storeId={id} />;
}
