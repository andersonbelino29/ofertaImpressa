import { type AuditInput, audit } from "evlog";
import { useLogger } from "evlog/elysia";

export type AuditSink = (input: AuditInput) => void;

/** On the request's wide event when there is one; a standalone audit entry otherwise. */
export const evlogAuditSink: AuditSink = (input) => {
	try {
		useLogger().audit(input);
	} catch {
		audit(input);
	}
};
