import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { StoreLayoutPage } from "@/features/kiosks/pages/layout-pages";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Kiosks.meta");
	return { title: t("storeLayoutTitle"), description: t("description") };
}

export default function Page() {
	return <StoreLayoutPage />;
}
