"use client";

import { KioskPreviewPage as KioskPreviewPageBase } from "@offer-hub/kiosk-station";
import type { ComponentProps } from "react";
import { platformApi } from "@/lib/api/clients";

export function KioskPreviewPage(
	props: Omit<
		ComponentProps<typeof KioskPreviewPageBase>,
		"apiClient"
	>,
) {
	return <KioskPreviewPageBase {...props} apiClient={platformApi} />;
}