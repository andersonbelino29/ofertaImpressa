"use client";

import { Megaphone, Plug, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SettingsTab } from "../model/tabs";
import { CompanyCard } from "./company-card";
import { OpeningHoursCard } from "./opening-hours-card";
import { ShortcutCard } from "./shortcut-card";
import { StoresCard } from "./stores-card";

/** Geral: company data, stores, opening hours and shortcuts. */
export function GeneralTab({
	referenceStoreId,
	can,
	onTab,
}: {
	referenceStoreId: string | null;
	can: (permission: string) => boolean;
	onTab: (tab: SettingsTab) => void;
}) {
	const t = useTranslations("Settings.shortcuts");
	return (
		<div className="flex flex-col gap-4">
			<div className="grid @3xl/main:grid-cols-2 @6xl/main:grid-cols-3 gap-4">
				<CompanyCard canEdit={can("company:update")} />
				<StoresCard canCreate={can("store:create")} />
				<OpeningHoursCard
					storeId={referenceStoreId}
					canEdit={can("store:update")}
				/>
			</div>
			<div className="grid @3xl/main:grid-cols-3 gap-4">
				<ShortcutCard
					icon={Printer}
					title={t("print.title")}
					description={t("print.description")}
					cta={t("print.cta")}
					href="/kiosks/simulate"
				/>
				<ShortcutCard
					icon={Megaphone}
					title={t("marketing.title")}
					description={t("marketing.description")}
					cta={t("marketing.cta")}
					onClick={() => onTab("marketing")}
				/>
				<ShortcutCard
					icon={Plug}
					title={t("integrations.title")}
					description={t("integrations.description")}
					cta={t("integrations.cta")}
					onClick={() => onTab("integrations")}
				/>
			</div>
		</div>
	);
}
