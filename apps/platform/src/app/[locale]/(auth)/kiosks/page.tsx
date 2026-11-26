import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { KiosksPage } from "@/features/kiosks/pages/kiosks-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Kiosks.meta");
	return { title: t("title"), description: t("description") };
}

export default function Page() {
	return <KiosksPage />;
}
