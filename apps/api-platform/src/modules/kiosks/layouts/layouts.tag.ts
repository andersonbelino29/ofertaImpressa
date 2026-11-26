import type { OpenApiTag } from "@offer-hub/openapi";

export const kioskLayoutsTag = {
	name: "Kiosk layouts",
	description:
		"Visual identity of the Totem screen, per store (default) and per kiosk. Resolution: kiosk → store default → store branding → built-in defaults.",
} satisfies OpenApiTag;
