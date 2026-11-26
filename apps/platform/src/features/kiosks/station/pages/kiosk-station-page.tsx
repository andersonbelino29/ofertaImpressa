"use client";

import { KioskStationPage as KioskStationPageBase } from "@offer-hub/kiosk-station";
import type { ComponentProps } from "react";
import { useRouter } from "@/i18n/navigation";

export function KioskStationPage(
	props: Omit<
		ComponentProps<typeof KioskStationPageBase>,
		"onNeedActivation" | "onUnauthorized"
	>,
) {
	const router = useRouter();
	return (
		<KioskStationPageBase
			{...props}
			onNeedActivation={() => router.replace("/totem")}
			onUnauthorized={() => router.replace("/totem")}
		/>
	);
}
