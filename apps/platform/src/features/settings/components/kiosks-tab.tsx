"use client";

import { MonitorSmartphone, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { KioskLayoutEditor } from "@/features/kiosks/layout/components/layout-editor";
import { ShortcutCard } from "./shortcut-card";

/** Totens: the Totem layout of the reference store + where to manage the devices. */
export function KiosksTab({
	referenceStoreId,
}: {
	referenceStoreId: string | null;
}) {
	const t = useTranslations("Settings.kiosks");
	return (
		<div
			className="flex flex-col gap-4"
			data-store-id={referenceStoreId ?? undefined}
		>
			{referenceStoreId ? (
				<KioskLayoutEditor storeId={referenceStoreId} />
			) : null}
			<div className="grid @3xl/main:grid-cols-2 gap-4">
				<ShortcutCard
					icon={MonitorSmartphone}
					title={t("manage.title")}
					description={t("manage.description")}
					cta={t("manage.cta")}
					href="/kiosks"
				/>
				<ShortcutCard
					icon={Printer}
					title={t("simulate.title")}
					description={t("simulate.description")}
					cta={t("simulate.cta")}
					href="/kiosks/simulate"
				/>
			</div>
		</div>
	);
}
