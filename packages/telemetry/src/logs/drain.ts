import { createFsDrain } from "evlog/fs";
import { createOTLPDrain } from "evlog/otlp";
import { composeDrains } from "evlog/toolkit";
import { resolveConfig } from "../config/telemetry-config";

export type EvlogDrainOptions = {
	serviceName?: string;
	otlpEndpoint?: string;
	includeFs?: boolean;
	recordShape?: "json" | "compact";
};

export function createTelemetryDrain(options: EvlogDrainOptions = {}) {
	const cfg = resolveConfig({
		serviceName: options.serviceName,
		otlpEndpoint: options.otlpEndpoint,
	});
	const endpoint = cfg.otlpEndpoint.replace(/\/$/, "");
	const includeFs = options.includeFs ?? process.env.NODE_ENV !== "production";

	const drains = [];

	if (endpoint) {
		drains.push(
			createOTLPDrain({
				endpoint,
				serviceName: cfg.serviceName,
				recordShape: options.recordShape ?? "compact",
				resourceAttributes: {
					"deployment.environment": cfg.environment,
				},
			}),
		);
	}

	if (includeFs || drains.length === 0) {
		drains.push(createFsDrain());
	}

	return composeDrains(drains);
}
