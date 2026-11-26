import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SimulatePage } from "@/features/kiosks/pages/simulate-page";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("Kiosks.meta");
	return { title: t("simulateTitle"), description: t("description") };
}

export default function Page() {
	return <SimulatePage />;
}
