import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { KioskFormPage } from "@/features/kiosks/pages/kiosk-form-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Kiosks.meta");
	return { title: t("editTitle"), description: t("description") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <KioskFormPage kioskId={id} />;
}
