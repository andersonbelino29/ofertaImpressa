import { metrics, trace } from "@opentelemetry/api";
import {
	InMemorySpanExporter,
	SimpleSpanProcessor,
} from "@opentelemetry/sdk-trace-base";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";

let exporter: InMemorySpanExporter | undefined;

export function useInMemoryTracing() {
	if (!exporter) {
		exporter = new InMemorySpanExporter();
		const provider = new NodeTracerProvider({
			spanProcessors: [new SimpleSpanProcessor(exporter)],
		});
		provider.register();
	}
	const current = exporter;
	return {
		spans: () => current.getFinishedSpans(),
		reset: () => current.reset(),
		tracer: trace.getTracer("test"),
		meter: metrics.getMeter("test"),
	};
}

let pgInstrumented = false;

/**
 * Postgres client spans in tests. Call before the first import of `pg`
 * (i.e. import the db/app modules dynamically afterwards).
 */
export async function instrumentPostgresForTests() {
	if (pgInstrumented) return;
	pgInstrumented = true;
	const [{ registerInstrumentations }, { PgInstrumentation }] =
		await Promise.all([
			import("@opentelemetry/instrumentation"),
			import("@opentelemetry/instrumentation-pg"),
		]);
	registerInstrumentations({
		instrumentations: [new PgInstrumentation({ requireParentSpan: true })],
	});
}
