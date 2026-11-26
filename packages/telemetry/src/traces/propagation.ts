import { type Context, context, propagation } from "@opentelemetry/api";

export type TraceCarrier = Record<string, string>;

export function injectTraceContext(carrier: TraceCarrier = {}): TraceCarrier {
	propagation.inject(context.active(), carrier);
	return carrier;
}

export function extractTraceContext(
	carrier: TraceCarrier | undefined,
): Context {
	return propagation.extract(context.active(), carrier ?? {});
}
