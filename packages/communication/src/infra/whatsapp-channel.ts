import type {
	DeliveryResult,
	MessageChannel,
	OutgoingMessage,
	WhatsappConnectionRepository,
	WhatsappGateway,
} from "../core/ports";
import { isActive } from "../core/whatsapp/whatsapp-connection";

/** Contacts keep national numbers; WhatsApp wants the country code. */
const BRAZIL = "55";
const FAILED: DeliveryResult = { status: "failed", externalId: null };

export type WhatsappChannelOptions = {
	connections: Pick<WhatsappConnectionRepository, "find">;
	gateway: WhatsappGateway;
	/** Used while the organization has no connected number. */
	fallback: MessageChannel;
};

/**
 * Sends through the organization's own WhatsApp number (via D-API) once it is
 * connected; until then falls back to the simulator. One failing message does
 * not stop the others: it comes back `failed`.
 */
export function createWhatsappMessageChannel(
	options: WhatsappChannelOptions,
): MessageChannel {
	const { connections, gateway, fallback } = options;

	const send = async (
		connectionId: string,
		message: OutgoingMessage,
	): Promise<DeliveryResult> => {
		const to = `${BRAZIL}${message.whatsapp}`;
		try {
			const { externalId } = message.template
				? await gateway.sendTemplate({
						connectionId,
						to,
						name: message.template.name,
						language: message.template.language,
						variables: message.template.variables,
					})
				: await gateway.sendText({ connectionId, to, text: message.body });
			return { status: "sent", externalId };
		} catch {
			return FAILED;
		}
	};

	return {
		name: "whatsapp",
		async deliver(organizationId, messages) {
			const connection = await connections.find(organizationId);
			if (!isActive(connection))
				return fallback.deliver(organizationId, messages);
			const { connectionId } = connection;
			const results: DeliveryResult[] = [];
			for (const message of messages)
				results.push(await send(connectionId, message));
			return results;
		},
	};
}
