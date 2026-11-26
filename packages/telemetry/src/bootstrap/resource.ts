import { resourceFromAttributes } from "@opentelemetry/resources";
import {
	ATTR_SERVICE_NAME,
	ATTR_SERVICE_VERSION,
} from "@opentelemetry/semantic-conventions";
import type { TelemetryConfig } from "../config/telemetry-config";

export function buildResource(cfg: TelemetryConfig) {
	return resourceFromAttributes({
		[ATTR_SERVICE_NAME]: cfg.serviceName,
		[ATTR_SERVICE_VERSION]: cfg.serviceVersion ?? "0.0.0",
		"deployment.environment": cfg.environment ?? "development",
		"service.runtime":
			typeof (globalThis as { Bun?: unknown }).Bun !== "undefined"
				? "bun"
				: "node",
	});
}
