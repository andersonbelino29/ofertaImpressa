"use client";

import { DEFAULT_LAYOUT } from "@offer-hub/kiosks";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { type SessionApi, simulationAdapter } from "../api/station-api";
import { KioskRuntime } from "../components/kiosk-runtime";
import { StationStage } from "../components/station-stage";
import { StatusScreen } from "../components/status-screen";
import { kioskTheme } from "../model/theme";

/** `/kiosk/preview?store=&kiosk=`: the same runtime on the admin simulation endpoints. */
export function KioskPreviewPage({
	storeId,
	kioskId,
	apiClient,
}: {
	storeId?: string | null;
	kioskId?: string | null;
	apiClient: SessionApi;
}) {
	const t = useTranslations("KioskStation.runtime");
	const adapter = useMemo(
		() => (storeId ? simulationAdapter({ storeId, kioskId }, apiClient) : null),
		[storeId, kioskId, apiClient],
	);
	if (!adapter) {
		return (
			<StationStage theme={kioskTheme(DEFAULT_LAYOUT)}>
				<StatusScreen
					kind="empty"
					title={t("unavailable")}
					description={t("missingStore")}
				/>
			</StationStage>
		);
	}
	return <KioskRuntime adapter={adapter} badge={t("simulation")} />;
}
