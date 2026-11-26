import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { KioskLayoutPage } from "@/features/kiosks/pages/layout-pages";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Kiosks.meta");
	return { title: t("kioskLayoutTitle"), description: t("description") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <KioskLayoutPage kioskId={id} />;
}
