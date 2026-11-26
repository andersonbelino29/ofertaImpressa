import { getTranslations } from "next-intl/server";
import { CampaignsPage } from "@/features/customers/campaigns/pages/campaigns-page";

export async function generateMetadata() {
	const t = await getTranslations("MessageCampaigns");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <CampaignsPage />;
}
