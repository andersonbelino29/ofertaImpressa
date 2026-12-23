"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ArrowRight, FileSpreadsheet, RefreshCw, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useWhatsappStatus } from "@/features/shell/whatsapp/api/hooks";
import { isWhatsappConnected } from "@/features/shell/whatsapp/model/whatsapp";
import { Link } from "@/i18n/navigation";
import { useIntegrationsStatus } from "../api/hooks";
import { aiModelLine, aiPill } from "../model/integrations";
import { SettingsCard, StatusPill } from "./settings-card";
import { SysmoCard } from "./sysmo-card";
import { WhatsappCard } from "./whatsapp-card";
import { WhatsappTemplatesCard } from "./whatsapp-templates-card";

const PILL_TONE = {
	configured: "success",
	pending: "warning",
	loading: "muted",
} as const;

/** Integrações: AI key, ERP (Sysmo) connection and imports, WhatsApp (D-API) and its templates. */
export function IntegrationsTab({
	canEditErp = false,
	canReadMessaging = false,
	canManageMessaging = false,
}: {
	canEditErp?: boolean;
	canReadMessaging?: boolean;
	canManageMessaging?: boolean;
}) {
	const t = useTranslations("Settings.integrations");
	const status = useIntegrationsStatus();
	const whatsapp = useWhatsappStatus(canReadMessaging);
	const pill = aiPill(status.data, status.isPending);

	return (
		<div className="grid @3xl/main:grid-cols-2 @6xl/main:grid-cols-3 gap-4">
			<SysmoCard canEdit={canEditErp} />
			<SettingsCard
				icon={Sparkles}
				title={t("ai.title")}
				badge={
					status.isError ? null : (
						<StatusPill tone={PILL_TONE[pill]}>
							{t(`ai.pill.${pill}`)}
						</StatusPill>
					)
				}
				description={aiModelLine(status.data, t("ai.automatic"))}
			>
				<p className="text-muted-foreground text-sm leading-relaxed">
					{t("ai.hint")}
				</p>
				{status.isError ? (
					<p role="alert" className="font-medium text-destructive text-sm">
						{t("ai.error")}
					</p>
				) : null}
				<div className="mt-auto flex flex-wrap gap-2">
					<Button
						variant="outline"
						disabled={status.isFetching}
						onClick={() => void status.refetch()}
					>
						<RefreshCw
							data-icon="inline-start"
							className={status.isFetching ? "animate-spin" : undefined}
						/>
						{t("ai.check")}
					</Button>
					<Button asChild>
						<Link href="/message-campaigns/new">
							{t("ai.copy")}
							<ArrowRight data-icon="inline-end" />
						</Link>
					</Button>
				</div>
			</SettingsCard>

			<SettingsCard
				icon={FileSpreadsheet}
				title={t("erp.title")}
				badge={<StatusPill tone="success">{t("erp.pill")}</StatusPill>}
				description={t("erp.description")}
			>
				<Button asChild className="mt-auto self-start">
					<Link href="/promotions/import">
						{t("erp.cta")}
						<ArrowRight data-icon="inline-end" />
					</Link>
				</Button>
			</SettingsCard>

			<WhatsappCard canRead={canReadMessaging} canManage={canManageMessaging} />
			{isWhatsappConnected(whatsapp.data) ? (
				<WhatsappTemplatesCard canManage={canManageMessaging} />
			) : null}
		</div>
	);
}
