import { getTranslations } from "next-intl/server";
import { NewCampaignPage } from "@/features/customers/campaigns/pages/new-campaign-page";

export async function generateMetadata() {
	const t = await getTranslations("MessageCampaigns.form");
	return { title: t("newTitle") };
}

export default function Page() {
	return <NewCampaignPage />;
}
