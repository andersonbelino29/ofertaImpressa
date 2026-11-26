import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { SettingsPage } from "@/features/settings/pages/settings-page";

export async function generateMetadata() {
	const t = await getTranslations("Settings.header");
	return { title: t("title") };
}

export default function Page() {
	return (
		<Suspense>
			<SettingsPage />
		</Suspense>
	);
}
