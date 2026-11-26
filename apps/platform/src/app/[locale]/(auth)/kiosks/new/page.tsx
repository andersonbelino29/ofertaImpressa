import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { KioskFormPage } from "@/features/kiosks/pages/kiosk-form-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Kiosks.meta");
	return { title: t("newTitle"), description: t("description") };
}

export default function Page() {
	return <KioskFormPage />;
}
