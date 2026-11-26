import type { MessageChannel } from "../core/ports";

/**
 * Channel used while no WhatsApp provider is connected: nothing leaves the
 * platform; every message is recorded as `sent` ("simulador").
 */
export function createSimulatedMessageChannel(): MessageChannel {
	return {
		name: "simulated",
		async deliver(_organizationId, messages) {
			return messages.map(() => "sent" as const);
		},
	};
}
