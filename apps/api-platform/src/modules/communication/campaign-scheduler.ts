import type { CommunicationModule } from "@offer-hub/communication/module";

export type SchedulerLogger = {
	info(message: string, fields?: Record<string, unknown>): void;
	error(message: string, fields?: Record<string, unknown>): void;
};

export const DEFAULT_SCHEDULER_INTERVAL_MS = 60_000;

/**
 * Sends due scheduled campaigns every `intervalMs` (`processDue` is idempotent,
 * so overlapping instances are safe). Ticks never overlap within one process.
 * Returns a function that stops the timer.
 */
export function startCampaignScheduler({
	communication,
	intervalMs = DEFAULT_SCHEDULER_INTERVAL_MS,
	logger,
}: {
	communication: Pick<CommunicationModule, "campaigns">;
	intervalMs?: number;
	logger: SchedulerLogger;
}): () => void {
	let running = false;
	const tick = async () => {
		if (running) return;
		running = true;
		try {
			const run = await communication.campaigns.processDue();
			if (run.sent.length > 0 || run.failed.length > 0)
				logger.info("message_campaign.process_due", {
					sent: run.sent.length,
					failed: run.failed.length,
					campaignIds: run.sent.map((s) => s.campaignId),
				});
			for (const failure of run.failed)
				logger.error("message_campaign.process_due_failed", {
					organizationId: failure.organizationId,
					campaignId: failure.campaignId,
					error: failure.error,
				});
		} catch (error) {
			logger.error("message_campaign.process_due_failed", {
				error: error instanceof Error ? error.message : String(error),
			});
		} finally {
			running = false;
		}
	};
	const timer = setInterval(tick, intervalMs);
	return () => clearInterval(timer);
}
