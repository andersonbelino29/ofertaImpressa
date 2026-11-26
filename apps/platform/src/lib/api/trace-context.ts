const hex = (bytes: number) =>
	Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
		b.toString(16).padStart(2, "0"),
	).join("");

/** W3C `traceparent` for a new trace started by the browser (sampled). */
export function newTraceparent(): string {
	return `00-${hex(16)}-${hex(8)}-01`;
}

/** Correlation id sent as `x-request-id`; the API echoes it back. */
export function newRequestId(): string {
	return crypto.randomUUID();
}

/** The trace id inside a `traceparent`. */
export function traceIdOf(traceparent: string): string {
	return traceparent.split("-")[1] ?? "";
}
