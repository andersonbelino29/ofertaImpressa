export type SqlSession = {
	query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
};

export const MIGRATION_LOCK_ID = 7_239_041_881;

export type AdvisoryLockOptions = {
	timeoutMs?: number;
	retryEveryMs?: number;
	onWait?: (elapsedMs: number) => void;
};

export async function withAdvisoryLock<T>(
	session: SqlSession,
	fn: () => Promise<T>,
	options: AdvisoryLockOptions = {},
): Promise<T> {
	const timeoutMs = options.timeoutMs ?? 5 * 60_000;
	const retryEveryMs = options.retryEveryMs ?? 2_000;
	const started = Date.now();

	for (;;) {
		const { rows } = await session.query(
			"select pg_try_advisory_lock($1) as locked",
			[MIGRATION_LOCK_ID],
		);
		if ((rows[0] as { locked?: boolean } | undefined)?.locked) break;

		const elapsed = Date.now() - started;
		if (elapsed >= timeoutMs) {
			throw new Error(
				`Timed out after ${timeoutMs}ms waiting for the migration lock (another migrator is running).`,
			);
		}
		options.onWait?.(elapsed);
		await new Promise((resolve) => setTimeout(resolve, retryEveryMs));
	}

	try {
		return await fn();
	} finally {
		await session.query("select pg_advisory_unlock($1)", [MIGRATION_LOCK_ID]);
	}
}
