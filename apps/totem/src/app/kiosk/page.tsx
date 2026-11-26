"use client";

import {
	createStationApi,
	KioskStationPage,
} from "@offer-hub/kiosk-station";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { API_URL, APP_VERSION } from "@/config";
import { createTotemPrinter } from "@/native/printer";

export default function KioskPage() {
	const router = useRouter();
	const api = useMemo(() => createStationApi(API_URL), []);
	const printer = useMemo(() => createTotemPrinter(), []);

	return (
		<KioskStationPage
			api={api}
			appVersion={APP_VERSION}
			printer={printer}
			onNeedActivation={() => router.replace("/totem")}
			onUnauthorized={() => router.replace("/totem")}
		/>
	);
}
