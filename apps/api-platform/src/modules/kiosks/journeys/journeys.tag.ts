import type { OpenApiTag } from "@offer-hub/openapi";

export const journeysTag = {
	name: "Journeys",
	description:
		"Impressions: one tap on the Totem that ends in a print request, with the customer's answer. Station calls use the station credential; simulation calls an admin session (`kiosk:read`).",
} satisfies OpenApiTag;
