import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TotemActivationPage } from "@/features/kiosks/station/pages/totem-activation-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("KioskStation.activation");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <TotemActivationPage />;
}
