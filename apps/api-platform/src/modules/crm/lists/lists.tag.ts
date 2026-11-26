import type { OpenApiTag } from "@offer-hub/openapi";

export const contactListsTag = {
	name: "Contact lists",
	description:
		"Send lists (Listas de envio): a contact can be in many lists. Deleting a list archives it.",
} satisfies OpenApiTag;
