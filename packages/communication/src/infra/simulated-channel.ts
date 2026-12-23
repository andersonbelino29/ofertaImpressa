import type { MessageChannel } from "../core/ports";

/**
 * Channel used while no WhatsApp number is connected: nothing leaves the
 * platform; every message is recorded as `sent` ("simulador").
 */
export function createSimulatedMessageChannel(): MessageChannel {
	return {
		name: "simulated",
		async deliver(_organizationId, messages) {
			return messages.map(() => ({
				status: "sent" as const,
				externalId: null,
			}));
		},
	};
}
