"use client";

import { Alert, AlertDescription } from "@offer-hub/ui/components/alert";
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useWhatsappStatus } from "@/features/shell/whatsapp/api/hooks";
import { isWhatsappConnected } from "@/features/shell/whatsapp/model/whatsapp";

/**
 * Where the messages go: through the connected WhatsApp number (each contact
 * gets the approved template), or into the simulator while none is connected.
 */
export function ChannelBanner() {
	const t = useTranslations("MessageCampaigns");
	const status = useWhatsappStatus();
	const connected = isWhatsappConnected(status.data);
	return (
		<Alert className="border-primary/20 bg-primary/5">
			<Info className="text-primary" />
			<AlertDescription className="text-foreground/80">
				{connected ? t("whatsapp.description") : t("simulator.description")}
			</AlertDescription>
		</Alert>
	);
}
