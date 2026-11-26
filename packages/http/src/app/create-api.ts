import {
	type TelemetryPluginOptions,
	telemetryPlugin,
} from "@offer-hub/telemetry/plugin";
import { type AnyElysia, Elysia } from "elysia";
import { errorPlugin } from "../errors/error-plugin";

import type { ToProblemOptions } from "../errors/to-problem";
import type { HealthCheck } from "../health/health-check";
import { healthRoutes } from "../health/health-routes";
import { type CorsOptions, corsPlugin } from "./cors";

export type CreateApiOptions = {
	name: string;
	version: string;
	environment?: string;
	telemetry?: Omit<TelemetryPluginOptions, "serviceName">;
	cors?: CorsOptions;
	docs?: AnyElysia;
	checks?: HealthCheck[];
	errors?: ToProblemOptions;
};

export function createApi(options: CreateApiOptions) {
	const checks = options.checks ?? [];

	return new Elysia({ name: `${options.name}-base` })
		.use(errorPlugin(options.errors))
		.use(telemetryPlugin({ serviceName: options.name, ...options.telemetry }))
		.use(corsPlugin(options.cors))
		.use(options.docs ?? new Elysia({ name: "no-docs" }))
		.use(
			healthRoutes({
				service: options.name,
				version: options.version,
				checks,
			}),
		);
}
