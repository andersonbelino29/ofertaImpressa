import {
	MESSAGE_DIRECTIONS,
	MESSAGE_KINDS,
	MESSAGE_STATUSES,
	type Message,
} from "@offer-hub/communication";
import { z } from "zod";

export const contactParamsSchema = z.object({ contactId: z.uuid() });

export const messageSchema = z
	.object({
		id: z.uuid(),
		direction: z.enum(MESSAGE_DIRECTIONS),
		kind: z.enum(MESSAGE_KINDS),
		body: z.string(),
		status: z.enum(MESSAGE_STATUSES),
		aiGenerated: z.boolean(),
		createdAt: z.iso.datetime(),
	})
	.meta({ id: "ConversationMessage" });

export function toMessageResponse(
	message: Message,
): z.infer<typeof messageSchema> {
	return {
		id: message.id,
		direction: message.direction,
		kind: message.kind,
		body: message.body,
		status: message.status,
		aiGenerated: message.aiGenerated,
		createdAt: message.createdAt.toISOString(),
	};
}
