export type { AuditSink } from "./audit/audit-sink";
export { evlogAuditSink } from "./audit/audit-sink";
export { startTelemetry } from "./bootstrap/sdk";
export type { TelemetryConfig } from "./config/telemetry-config";
export { resolveConfig } from "./config/telemetry-config";
export { identifyRequest } from "./context/identify";
export { trackOperation } from "./context/operation";
export type {
	RequestContext,
	RequestIdentity,
} from "./context/request-context";
export {
	getCorrelationId,
	getRequestContext,
	setRequestIdentity,
} from "./context/request-context";
export type {
	AnyEventPublisher,
	AuditEventsOptions,
} from "./events/audit-events";
export { auditEvents } from "./events/audit-events";
export type {
	EventSink,
	EvlogEventPublisher,
	PublishedEvent,
} from "./events/evlog-event-publisher";
export { createEvlogEventPublisher } from "./events/evlog-event-publisher";
export type { EvlogDrainOptions } from "./logs/drain";
export { createTelemetryDrain } from "./logs/drain";
export { createCorrelatedEnrichers } from "./logs/enrichers";
export type { HttpMetricAttributes } from "./metrics/http-metrics";
export { recordHttpRequest } from "./metrics/http-metrics";
export { metrics } from "./metrics/metrics";
export { measureOperation } from "./metrics/operation-metrics";
export { resolveRequestId } from "./plugin/request-id";
export type { TraceCarrier } from "./traces/propagation";
export {
	extractTraceContext,
	injectTraceContext,
} from "./traces/propagation";
export type { RequestErrorInfo } from "./traces/record-error";
export { recordRequestError } from "./traces/record-error";
export { getTraceId, span, traced } from "./traces/tracer";
