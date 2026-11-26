import {
	isSpanContextValid,
	type Span,
	SpanKind,
	SpanStatusCode,
	trace,
} from "@opentelemetry/api";
import {
	getRequestTraceId,
	setRequestTraceId,
} from "../context/request-context";

const tracer = trace.getTracer("app");

export function traced<T>(
	name: string,
	set: { status?: number | string },
	fn: () => Promise<T>,
): Promise<T> {
	return tracer.startActiveSpan(
		name,
		{ kind: SpanKind.INTERNAL },
		async (span) => {
			setRequestTraceId(span.spanContext().traceId);
			try {
				const result = await fn();
				const status = typeof set.status === "number" ? set.status : 200;
				span.setAttribute("http.response.status_code", status);
				if (status >= 400) span.setStatus({ code: SpanStatusCode.ERROR });
				return result;
			} catch (err) {
				span.recordException(err as Error);
				span.setAttribute("http.response.status_code", 500);
				span.setStatus({ code: SpanStatusCode.ERROR, message: String(err) });
				throw err;
			} finally {
				span.end();
			}
		},
	);
}

export function span<T>(
	name: string,
	fn: (span: Span) => Promise<T>,
): Promise<T> {
	return tracer.startActiveSpan(
		name,
		{ kind: SpanKind.INTERNAL },
		async (s) => {
			try {
				return await fn(s);
			} catch (err) {
				s.recordException(err as Error);
				s.setStatus({ code: SpanStatusCode.ERROR, message: String(err) });
				throw err;
			} finally {
				s.end();
			}
		},
	);
}

export function getTraceId(): string {
	const fromRequest = getRequestTraceId();
	if (fromRequest) return fromRequest;
	const active = trace.getActiveSpan()?.spanContext();
	return active && isSpanContextValid(active) ? active.traceId : "";
}
