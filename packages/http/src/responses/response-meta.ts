import { getCorrelationId, getTraceId } from "@offer-hub/telemetry";
import type { ResponseMeta } from "../schemas/response-meta.schema";

export function responseMeta(): ResponseMeta {
	return {
		requestId: getCorrelationId() ?? "",
		traceId: getTraceId() || undefined,
	};
}
