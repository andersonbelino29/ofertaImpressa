"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { useTranslations } from "next-intl";
import { STATUS_BADGE } from "../model/labels";
import type { PromotionStatus } from "../model/types";

export function StatusBadge({ status }: { status: PromotionStatus }) {
	const t = useTranslations("Promotions.status");
	return <Badge variant={STATUS_BADGE[status]}>{t(status)}</Badge>;
}
