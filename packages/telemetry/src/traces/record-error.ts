import { SpanStatusCode, trace } from "@opentelemetry/api";
import { useLogger } from "evlog/elysia";

export type RequestErrorInfo = {
	status: number;
	code: string;
};

export function recordRequestError(error: unknown, info: RequestErrorInfo) {
	const err = error instanceof Error ? error : new Error(String(error));

	const span = trace.getActiveSpan();
	if (span) {
		span.setAttribute("error.type", info.code);
		span.setAttribute("http.response.status_code", info.status);
		if (info.status >= 500) {
			span.recordException(err);
			span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
		}
	}

	try {
		const log = useLogger();
		if (info.status >= 500) {
			log.error(err, { error: { code: info.code } });
		} else {
			log.set({
				error: { code: info.code, status: info.status, message: err.message },
			});
		}
	} catch {}
}
