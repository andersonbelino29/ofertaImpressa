/**
 * WhatsApp lets a business answer with free text only within 24h of the
 * customer's last message; outside it only an approved template can be sent.
 */
export const SESSION_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isWithinSession(lastInboundAt: Date | null, now: Date) {
	return (
		lastInboundAt !== null &&
		now.getTime() - lastInboundAt.getTime() < SESSION_WINDOW_MS
	);
}
