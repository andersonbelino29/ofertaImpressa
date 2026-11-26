"use client";

import { TotemActivationPage as TotemActivationPageBase } from "@offer-hub/kiosk-station";
import type { ComponentProps } from "react";
import { Logo } from "@/features/shell/logo";
import { useRouter } from "@/i18n/navigation";

export function TotemActivationPage(
	props: Omit<
		ComponentProps<typeof TotemActivationPageBase>,
		"onActivated" | "onAlreadyActivated" | "Logo"
	>,
) {
	const router = useRouter();
	return (
		<TotemActivationPageBase
			{...props}
			Logo={Logo}
			onAlreadyActivated={() => router.replace("/kiosk")}
			onActivated={() => router.replace("/kiosk")}
		/>
	);
}
