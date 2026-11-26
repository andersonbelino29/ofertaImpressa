"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { useTranslations } from "next-intl";
import { STATUS_BADGE } from "../model/labels";
import type { CampaignStatus } from "../model/types";

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
	const t = useTranslations("MessageCampaigns.status");
	return <Badge variant={STATUS_BADGE[status]}>{t(status)}</Badge>;
}
