import type { AuditSink } from "../audit/audit-sink";
import { getRequestContext } from "../context/request-context";

/** Any event publisher: every context port is assignable to and from it. */
export type AnyEventPublisher = {
	publish(
		type: string,
		organizationId: string,
		payload: object,
	): Promise<void> | void;
};

export type AuditEventsOptions = {
	audit?: AuditSink;
};

type Changes = Record<string, { from: unknown; to: unknown }>;

function actor() {
	const request = getRequestContext();
	if (request?.userId) return { type: "user" as const, id: request.userId };
	if (request?.apiKeyId) return { type: "api" as const, id: request.apiKeyId };
	return { type: "system" as const, id: "worker" };
}

/** `store.status_changed` → `store.change_status`, `network.created` → `network.create`. */
export function auditAction(type: string): string {
	const [entity = type, verb = ""] = type.split(".");
	const action = verb
		.replace(/_changed$/, "")
		.replace(/^(created|updated|deleted)$/, (v) => v.slice(0, -1));
	return verb.endsWith("_changed")
		? `${entity}.change_${action}`
		: `${entity}.${action}`;
}

/** before/after of the changed fields only. */
export function auditChanges(payload: Record<string, unknown>, entity: string) {
	if (payload.changes && typeof payload.changes === "object") {
		const before: Record<string, unknown> = {};
		const after: Record<string, unknown> = {};
		for (const [field, change] of Object.entries(payload.changes as Changes)) {
			before[field] = change.from;
			after[field] = change.to;
		}
		return { before, after };
	}
	if ("from" in payload && "to" in payload) {
		return { before: { status: payload.from }, after: { status: payload.to } };
	}
	const { [`${entity}Id`]: _id, ...after } = payload;
	return { after };
}

/**
 * Wraps an event publisher so every committed event of any area is also
 * audited (who, what, before/after; payloads carry no personal data).
 * Auditing never fails the operation.
 */
export function auditEvents(
	events: AnyEventPublisher,
	options: AuditEventsOptions = {},
): AnyEventPublisher {
	return {
		async publish(type, organizationId, payload) {
			await events.publish(type, organizationId, payload);
			const data = payload as Record<string, unknown>;
			const entity = type.split(".")[0] ?? type;
			try {
				options.audit?.({
					action: auditAction(type),
					actor: actor(),
					target: {
						type: entity,
						id: String(data[`${entity}Id`] ?? ""),
						organizationId,
					},
					outcome: "success",
					changes: auditChanges(data, entity),
				});
			} catch {
				// auditing never breaks a committed operation
			}
		},
	};
}
