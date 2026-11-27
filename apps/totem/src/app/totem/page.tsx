"use client";

import {
	createStationApi,
	TotemActivationPage,
} from "@offer-hub/kiosk-station";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { API_URL, STATION_DEBUG_ERRORS } from "@/config";

export default function TotemPage() {
	const router = useRouter();
	const api = useMemo(() => createStationApi(API_URL), []);

	return (
		<TotemActivationPage
			api={api}
			apiUrl={API_URL}
			debugErrors={STATION_DEBUG_ERRORS}
			onActivated={() => router.replace("/kiosk")}
			onAlreadyActivated={() => router.replace("/kiosk")}
		/>
	);
}
