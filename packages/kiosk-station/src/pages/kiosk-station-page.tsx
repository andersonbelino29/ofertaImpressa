"use client";

import { useEffect, useState } from "react";
import {
	createStationApi,
	type RuntimeAdapter,
	stationAdapter,
} from "../api/station-api";
import { KioskRuntime } from "../components/kiosk-runtime";
import { readCredentials } from "../model/credentials";
import { isTestEnv } from "../model/env";
import type { Printer } from "../model/print";

const defaultGoTotem = () => {
	if (isTestEnv()) return;
	if (typeof location !== "undefined") location.assign("/totem");
};

/** `/kiosk`: the paired station (credential in localStorage) or back to `/totem`. */
export function KioskStationPage({
	api = createStationApi(),
	appVersion = "web",
	printer,
	onNeedActivation = defaultGoTotem,
	onUnauthorized = defaultGoTotem,
}: {
	api?: ReturnType<typeof createStationApi>;
	/** Sent as `?version=` on every snapshot (heartbeat). */
	appVersion?: string;
	printer?: Printer;
	onNeedActivation?: () => void;
	onUnauthorized?: () => void;
}) {
	const [adapter, setAdapter] = useState<RuntimeAdapter | null>(null);

	useEffect(() => {
		const credentials = readCredentials();
		if (!credentials) onNeedActivation();
		else setAdapter(stationAdapter(credentials, api, { version: appVersion }));
	}, [api, appVersion, onNeedActivation]);

	if (!adapter) return <main className="h-dvh w-screen bg-[#08160e]" />;
	return (
		<KioskRuntime
			adapter={adapter}
			printer={printer}
			onUnauthorized={onUnauthorized}
		/>
	);
}
