import { getTranslations } from "next-intl/server";
import { ApiKeysPage } from "@/features/admin/api-keys/pages/api-keys-page";

export async function generateMetadata() {
	const t = await getTranslations("ApiKeys.page");
	return { title: t("title") };
}

export default function Page() {
	return <ApiKeysPage />;
}
