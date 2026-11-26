import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { KioskStationPage } from "@/features/kiosks/station/pages/kiosk-station-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("KioskStation.runtime");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <KioskStationPage />;
}
