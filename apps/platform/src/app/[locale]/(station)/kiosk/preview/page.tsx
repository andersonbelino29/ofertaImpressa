import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { KioskPreviewPage } from "@/features/kiosks/station/pages/kiosk-preview-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("KioskStation.runtime");
	return { title: t("previewDocumentTitle") };
}

const first = (value: string | string[] | undefined) =>
	(Array.isArray(value) ? value[0] : value) ?? null;

export default async function Page({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const params = await searchParams;
	return (
		<KioskPreviewPage
			storeId={first(params.store)}
			kioskId={first(params.kiosk)}
		/>
	);
}
