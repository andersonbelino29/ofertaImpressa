"use client";

import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { ForbiddenState } from "@/features/shell/states/screen-state";
import { useRouter } from "@/i18n/navigation";
import { CampaignForm } from "../components/campaign-form";
import { SimulatorBanner } from "../components/simulator-banner";
import { emptyCampaignForm } from "../model/campaign-form";
import { CAMPAIGNS_HREF, campaignHref } from "../model/filters";

export function NewCampaignPage() {
	const t = useTranslations("MessageCampaigns");
	const access = usePermissions();
	const router = useRouter();

	if (!access.isLoading && !access.can("messaging:send"))
		return <ForbiddenState />;

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={t("form.newTitle")}
				description={t("form.newDescription")}
				crumbs={[{ title: t("title"), href: CAMPAIGNS_HREF }]}
				current={t("form.newTitle")}
			/>
			<SimulatorBanner />
			<CampaignForm
				defaultValues={emptyCampaignForm()}
				onDone={(saved) => router.push(campaignHref(saved.id))}
				onCancel={() => router.push(CAMPAIGNS_HREF)}
			/>
		</div>
	);
}
