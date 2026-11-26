import type { OpenApiTag } from "@offer-hub/openapi";

export const stationsTag = {
	name: "Stations",
	description:
		"The physical device of a Totem: pairing code (admin), activation (public) and the station runtime, authenticated by `x-station-id` + `x-station-secret`.",
} satisfies OpenApiTag;
