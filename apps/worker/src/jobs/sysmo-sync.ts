import type { ErpSyncResult } from "@offer-hub/promotions";

export type SysmoSyncLogger = {
	info(message: string, fields?: Record<string, unknown>): void;
	error(message: string, fields?: Record<string, unknown>): void;
};

export type SysmoSyncConnection = {
	organizationId: string;
	syncRequestedAt: Date | null;
};

export const SYSMO_SYNC_INTERVAL_MS = 30 * 60_000;
export const SYSMO_SYNC_REQUEST_INTERVAL_MS = 60_000;

/**
 * Syncs Sysmo promotions for every ready organization in parallel.
 * Full rounds every `intervalMs`; organizations with `syncRequestedAt`
 * also run every `requestIntervalMs`. The same organization never overlaps.
 */
export function startSysmoSync({
	listReady,
	syncOrganization,
	intervalMs = SYSMO_SYNC_INTERVAL_MS,
	requestIntervalMs = SYSMO_SYNC_REQUEST_INTERVAL_MS,
	logger,
}: {
	listReady: () => Promise<SysmoSyncConnection[]>;
	syncOrganization: (organizationId: string) => Promise<ErpSyncResult>;
	intervalMs?: number;
	requestIntervalMs?: number;
	logger: SysmoSyncLogger;
}): () => void {
	const running = new Set<string>();

	const runOne = async (organizationId: string, onlyRequested: boolean) => {
		if (running.has(organizationId)) return;
		running.add(organizationId);
		try {
			const result = await syncOrganization(organizationId);
			logger.info("erp.sysmo_sync", {
				organizationId: result.organizationId,
				created: result.created,
				updated: result.updated,
				skipped: result.skipped,
				warning: result.warning,
				onlyRequested,
			});
		} catch (error) {
			logger.error("erp.sysmo_sync_failed", {
				organizationId,
				error: error instanceof Error ? error.message : String(error),
				onlyRequested,
			});
		} finally {
			running.delete(organizationId);
		}
	};

	const tick = async (onlyRequested: boolean) => {
		let connections: SysmoSyncConnection[];
		try {
			connections = await listReady();
		} catch (error) {
			logger.error("erp.sysmo_sync_failed", {
				error: error instanceof Error ? error.message : String(error),
				onlyRequested,
			});
			return;
		}
		const selected = onlyRequested
			? connections.filter((c) => c.syncRequestedAt != null)
			: connections;
		await Promise.all(
			selected.map((connection) =>
				runOne(connection.organizationId, onlyRequested),
			),
		);
	};

	void tick(false);
	const full = setInterval(() => void tick(false), intervalMs);
	const requested = setInterval(() => void tick(true), requestIntervalMs);
	return () => {
		clearInterval(full);
		clearInterval(requested);
	};
}
