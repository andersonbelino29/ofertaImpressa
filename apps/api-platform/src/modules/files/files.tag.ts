import type { OpenApiTag } from "@offer-hub/openapi";

export const filesTag = {
	name: "Files",
	description:
		"Uploaded images (store and Totem logos). Uploads need a credential; reading a file is public (its key is unguessable).",
} satisfies OpenApiTag;
