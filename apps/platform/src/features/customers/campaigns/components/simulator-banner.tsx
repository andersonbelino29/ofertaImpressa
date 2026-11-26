"use client";

import { Alert, AlertDescription } from "@offer-hub/ui/components/alert";
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";

/** The channel is simulated: nothing leaves the platform yet. */
export function SimulatorBanner() {
	const t = useTranslations("MessageCampaigns.simulator");
	return (
		<Alert className="border-primary/20 bg-primary/5">
			<Info className="text-primary" />
			<AlertDescription className="text-foreground/80">
				{t("description")}
			</AlertDescription>
		</Alert>
	);
}
