import type { OpenApiTag } from "@offer-hub/http";

export const meTag = {
	name: "Me",
	description: "The authenticated caller",
} satisfies OpenApiTag;
