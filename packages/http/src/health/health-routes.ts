import { Elysia } from "elysia";
import { log } from "evlog";
import { DEFAULT_TAGS } from "../app/default-tags";
import { ok } from "../responses/respond";
import {
	type CheckResult,
	livenessSchema,
	readinessSchema,
} from "./health.schemas";
import type { HealthCheck } from "./health-check";
import { runCheck } from "./run-check";

export type HealthRoutesOptions = {
	service: string;
	version: string;
	checks?: HealthCheck[];
};

export function healthRoutes(options: HealthRoutesOptions) {
	const startedAt = Date.now();
	const checks = options.checks ?? [];

	return new Elysia({ name: "ofertahub-health" })
		.get(
			"/health",
			() =>
				ok({
					status: "ok" as const,
					service: options.service,
					version: options.version,
					uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
				}),
			{
				response: { 200: livenessSchema },
				detail: { tags: [DEFAULT_TAGS.health.name], summary: "Liveness probe" },
			},
		)
		.get(
			"/ready",
			async ({ set }) => {
				const results = await Promise.all(checks.map(runCheck));
				const byName = Object.fromEntries(
					checks.map((check, i) => [check.name, results[i] as CheckResult]),
				);
				const healthy = results.every((r) => r.status === "ok");
				if (!healthy) {
					set.status = 503;
					log.warn({ readiness: { status: "degraded", checks: byName } });
				}
				return ok({
					status: healthy ? ("ok" as const) : ("degraded" as const),
					checks: byName,
				});
			},
			{
				response: { 200: readinessSchema, 503: readinessSchema },
				detail: {
					tags: [DEFAULT_TAGS.health.name],
					summary: "Readiness probe (dependencies)",
				},
			},
		);
}
