import { startTelemetry } from "@offer-hub/telemetry/bootstrap/sdk";
import { ENV } from "./env.server";

startTelemetry({
	serviceName: ENV.OTEL_SERVICE_NAME,
	serviceVersion: ENV.OTEL_SERVICE_VERSION,
	environment: ENV.NODE_ENV,
	otlpEndpoint: ENV.OTEL_EXPORTER_OTLP_ENDPOINT,
	metricIntervalMs: ENV.OTEL_METRIC_EXPORT_INTERVAL,
	instrumentPg: true,
	instrumentRedis: true,
});
