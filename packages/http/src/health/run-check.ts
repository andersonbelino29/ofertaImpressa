import type { CheckResult } from "./health.schemas";
import type { HealthCheck } from "./health-check";

const DEFAULT_TIMEOUT_MS = 1000;

export async function runCheck(check: HealthCheck): Promise<CheckResult> {
	const started = performance.now();
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			check.check(),
			new Promise((_, reject) => {
				timer = setTimeout(
					() => reject(new Error("timeout")),
					check.timeoutMs ?? DEFAULT_TIMEOUT_MS,
				);
			}),
		]);
		return { status: "ok", latencyMs: Math.round(performance.now() - started) };
	} catch (error) {
		return {
			status: "error",
			latencyMs: Math.round(performance.now() - started),
			error: error instanceof Error ? error.message : String(error),
		};
	} finally {
		clearTimeout(timer);
	}
}
