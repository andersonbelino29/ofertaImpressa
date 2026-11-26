export interface TelemetryConfig {
	serviceName: string;
	serviceVersion?: string;
	environment?: string;
	otlpEndpoint?: string;
	metricIntervalMs?: number;
	instrumentPg?: boolean;
	instrumentRedis?: boolean;
}

export function resolveConfig(
	overrides: Partial<TelemetryConfig> = {},
): Required<
	Pick<
		TelemetryConfig,
		| "serviceName"
		| "serviceVersion"
		| "environment"
		| "otlpEndpoint"
		| "metricIntervalMs"
		| "instrumentPg"
		| "instrumentRedis"
	>
> {
	return {
		serviceName:
			overrides.serviceName ?? process.env.OTEL_SERVICE_NAME ?? "app",
		serviceVersion:
			overrides.serviceVersion ?? process.env.OTEL_SERVICE_VERSION ?? "0.0.0",
		environment: overrides.environment ?? process.env.NODE_ENV ?? "development",
		otlpEndpoint:
			overrides.otlpEndpoint ?? process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? "",
		metricIntervalMs:
			overrides.metricIntervalMs ??
			Number(process.env.OTEL_METRIC_EXPORT_INTERVAL ?? 10_000),
		instrumentPg: overrides.instrumentPg ?? false,
		instrumentRedis: overrides.instrumentRedis ?? false,
	};
}
