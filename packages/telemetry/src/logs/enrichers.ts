import {
	createDefaultEnrichers,
	createTraceContextEnricher,
} from "evlog/enrichers";
import { getRequestContext } from "../context/request-context";
import { getTraceId } from "../traces/tracer";

export function createCorrelatedEnrichers() {
	const defaults = createDefaultEnrichers();
	const fromHeaders = createTraceContextEnricher({ overwrite: true });

	return async (ctx: Parameters<typeof fromHeaders>[0]) => {
		await defaults(ctx);
		fromHeaders(ctx);

		const event = ctx.event as Record<string, unknown>;
		const request = getRequestContext();
		if (request) {
			event.requestId = request.requestId;
			if (request.spanId) event.spanId = request.spanId;
			event.organizationId ??= request.organizationId;
			event.userId ??= request.userId;
			event.apiKeyId ??= request.apiKeyId;
		}

		const activeTraceId = getTraceId();
		if (activeTraceId) {
			event.traceId = activeTraceId;
			event.trace_id = activeTraceId;
		}
	};
}
