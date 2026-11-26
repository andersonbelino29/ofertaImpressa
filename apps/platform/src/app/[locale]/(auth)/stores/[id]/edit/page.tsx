import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { StoreFormPage } from "@/features/stores/stores/pages/store-form-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Stores.meta");
	return { title: t("editTitle"), description: t("description") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <StoreFormPage storeId={id} />;
}
