import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { StoresPage } from "@/features/stores/stores/pages/stores-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Stores.meta");
	return { title: t("title"), description: t("description") };
}

export default function Page() {
	return <StoresPage />;
}
