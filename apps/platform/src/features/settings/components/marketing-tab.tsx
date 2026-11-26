"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ArrowRight, Megaphone, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { WelcomeMessageEditor } from "@/features/customers/contacts/components/welcome-message-editor";
import { Link } from "@/i18n/navigation";
import { SettingsCard } from "./settings-card";

/** Marketing: welcome message of the reference store + campaigns and consent. */
export function MarketingTab({
	referenceStoreId,
}: {
	referenceStoreId: string | null;
}) {
	const t = useTranslations("Settings.marketing");
	return (
		<div
			className="grid @3xl/main:grid-cols-2 gap-4"
			data-store-id={referenceStoreId ?? undefined}
		>
			{referenceStoreId ? (
				<WelcomeMessageEditor storeId={referenceStoreId} />
			) : null}
			<SettingsCard
				icon={Megaphone}
				title={t("campaigns.title")}
				description={t("campaigns.description")}
			>
				<Button asChild className="self-start">
					<Link href="/message-campaigns">
						{t("campaigns.cta")}
						<ArrowRight data-icon="inline-end" />
					</Link>
				</Button>
				<div className="flex items-start gap-3 rounded-lg bg-muted/50 p-4">
					<ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
					<div className="space-y-1">
						<h3 className="font-medium text-sm">{t("consent.title")}</h3>
						<p className="text-muted-foreground text-sm">
							{t("consent.description")}
						</p>
					</div>
				</div>
			</SettingsCard>
		</div>
	);
}
