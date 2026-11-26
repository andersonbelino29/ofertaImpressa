import { type Counter, type Histogram, metrics } from "@opentelemetry/api";

export const HTTP_DURATION_BUCKETS_MS = [
	5, 10, 25, 50, 75, 100, 250, 500, 750, 1000, 2500, 5000, 7500, 10000,
];

export type HttpMetricAttributes = {
	"http.request.method": string;
	"http.route": string;
	"http.response.status_code": number;
};

let instruments: { requests: Counter; duration: Histogram } | undefined;

function getInstruments() {
	instruments ??= {
		requests: metrics.getMeter("http").createCounter("http.server.requests", {
			description: "Total HTTP server requests",
		}),
		duration: metrics
			.getMeter("http")
			.createHistogram("http.server.request.duration", {
				description: "Duration of HTTP server requests",
				unit: "ms",
				advice: { explicitBucketBoundaries: HTTP_DURATION_BUCKETS_MS },
			}),
	};
	return instruments;
}

export function recordHttpRequest(
	attributes: HttpMetricAttributes,
	durationMs: number,
) {
	const { requests, duration } = getInstruments();
	requests.add(1, attributes);
	duration.record(durationMs, attributes);
}
