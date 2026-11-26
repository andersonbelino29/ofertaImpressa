import { DiagConsoleLogger, DiagLogLevel, diag } from "@opentelemetry/api";
import { logs } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { IORedisInstrumentation } from "@opentelemetry/instrumentation-ioredis";
import { PgInstrumentation } from "@opentelemetry/instrumentation-pg";
import {
	BatchLogRecordProcessor,
	LoggerProvider,
} from "@opentelemetry/sdk-logs";
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { NodeSDK } from "@opentelemetry/sdk-node";
import {
	resolveConfig,
	type TelemetryConfig,
} from "../config/telemetry-config";
import { buildResource } from "./resource";

let started = false;

export function startTelemetry(overrides: Partial<TelemetryConfig> = {}) {
	if (started) return;
	started = true;

	const cfg = resolveConfig(overrides);
	if (!cfg.otlpEndpoint) {
		return;
	}

	const instrumentations = [
		...(cfg.instrumentPg
			? [new PgInstrumentation({ requireParentSpan: true })]
			: []),
		...(cfg.instrumentRedis
			? [new IORedisInstrumentation({ requireParentSpan: true })]
			: []),
	];

	diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.ERROR);

	const base = cfg.otlpEndpoint.replace(/\/$/, "");
	const resource = buildResource(cfg);

	const sdk = new NodeSDK({
		resource,
		traceExporter: new OTLPTraceExporter({ url: `${base}/v1/traces` }),
		metricReader: new PeriodicExportingMetricReader({
			exporter: new OTLPMetricExporter({ url: `${base}/v1/metrics` }),
			exportIntervalMillis: cfg.metricIntervalMs,
		}),
		instrumentations,
	});
	sdk.start();

	const loggerProvider = new LoggerProvider({
		resource,
		processors: [
			new BatchLogRecordProcessor(
				new OTLPLogExporter({ url: `${base}/v1/logs` }),
			),
		],
	});
	logs.setGlobalLoggerProvider(loggerProvider);

	const nodeProcess = globalThis.process;
	if (typeof nodeProcess?.on !== "function") return;

	const shutdown = async () => {
		try {
			await loggerProvider.shutdown();
			await sdk.shutdown();
		} finally {
			nodeProcess.exit(0);
		}
	};
	nodeProcess.on("SIGTERM", shutdown);
	nodeProcess.on("SIGINT", shutdown);
}
