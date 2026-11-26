import { trace } from "@opentelemetry/api";
import { useLogger } from "evlog/elysia";
import { measureOperation } from "../metrics/operation-metrics";

type Fields = Record<string, unknown>;

function setOnWideEvent(fields: Fields) {
	try {
		useLogger().set(fields);
	} catch {
		// outside a request (worker, test): no wide event to enrich
	}
}

/**
 * Names the business operation of the request on the wide event and the
 * active span (`operation: "store.create"`), adds entity fields, and records
 * `outcome` (`success` | `failure`) plus `app.operation.*` metrics.
 * `describe` adds fields from the result (ids, statuses) — never personal data.
 */
export async function trackOperation<T>(
	operation: string,
	fields: Fields,
	fn: () => Promise<T>,
	describe?: (result: T) => Fields,
): Promise<T> {
	trace.getActiveSpan()?.setAttribute("app.operation", operation);
	setOnWideEvent({ operation, ...fields });
	try {
		const result = await measureOperation(operation, fn);
		setOnWideEvent({ outcome: "success", ...describe?.(result) });
		return result;
	} catch (error) {
		setOnWideEvent({ outcome: "failure" });
		throw error;
	}
}
