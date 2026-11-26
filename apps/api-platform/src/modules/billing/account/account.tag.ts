import type { OpenApiTag } from "@offer-hub/openapi";

export const accountTag = {
	name: "Account",
	description:
		"The account's subscription: free trial (started on first access), plan and whether the account may operate.",
} satisfies OpenApiTag;
