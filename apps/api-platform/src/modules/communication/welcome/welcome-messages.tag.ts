import type { OpenApiTag } from "@offer-hub/openapi";

export const welcomeMessagesTag = {
	name: "Welcome messages",
	description:
		"Mensagem de boas-vindas per store, with `[NOME]` and `[LOJA]` placeholders. Not sent automatically while no real channel is connected.",
} satisfies OpenApiTag;
