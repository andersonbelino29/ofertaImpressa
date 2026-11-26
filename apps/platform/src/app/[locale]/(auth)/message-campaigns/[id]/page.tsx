import { getTranslations } from "next-intl/server";
import { CampaignDetailPage } from "@/features/customers/campaigns/pages/campaign-detail-page";

export async function generateMetadata() {
	const t = await getTranslations("MessageCampaigns.detail");
	return { title: t("documentTitle") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <CampaignDetailPage id={id} />;
}
