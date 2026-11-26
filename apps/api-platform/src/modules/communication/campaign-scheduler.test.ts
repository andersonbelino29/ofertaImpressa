import { describe, expect, it } from "bun:test";
import type { DueRun } from "@offer-hub/communication";
import { startCampaignScheduler } from "./campaign-scheduler";

function setup(runs: (DueRun | { reject: unknown })[]) {
	const logs: {
		level: string;
		message: string;
		fields?: Record<string, unknown>;
	}[] = [];
	let calls = 0;
	const communication = {
		campaigns: {
			processDue: async () => {
				calls += 1;
				const next = runs.shift() ?? { sent: [], failed: [] };
				if ("reject" in next) throw next.reject;
				return next;
			},
		},
	} as unknown as Parameters<typeof startCampaignScheduler>[0]["communication"];
	const logger = {
		info: (message: string, fields?: Record<string, unknown>) =>
			logs.push({ level: "info", message, fields }),
		error: (message: string, fields?: Record<string, unknown>) =>
			logs.push({ level: "error", message, fields }),
	};
	return { communication, logger, logs, calls: () => calls };
}

const waitFor = async (check: () => boolean) => {
	for (let i = 0; i < 100 && !check(); i++) await Bun.sleep(5);
};

describe("startCampaignScheduler", () => {
	it("processes due campaigns on every tick and logs what happened", async () => {
		const s = setup([
			{
				sent: [{ organizationId: "o", campaignId: "c1", recipientsCount: 2 }],
				failed: [{ organizationId: "o", campaignId: "c2", error: "boom" }],
			},
			{ reject: new Error("db down") },
			{ reject: "not an error" },
		]);
		const stop = startCampaignScheduler({ ...s, intervalMs: 5 });
		await waitFor(() => s.calls() >= 4);
		stop();
		expect(s.logs[0]).toEqual({
			level: "info",
			message: "message_campaign.process_due",
			fields: { sent: 1, failed: 1, campaignIds: ["c1"] },
		});
		expect(s.logs[1]).toMatchObject({
			level: "error",
			fields: { campaignId: "c2", error: "boom" },
		});
		expect(s.logs[2]).toMatchObject({
			level: "error",
			fields: { error: "db down" },
		});
		expect(s.logs[3]).toMatchObject({
			level: "error",
			fields: { error: "not an error" },
		});
		expect(s.logs.length).toBe(4);
		const calls = s.calls();
		await Bun.sleep(20);
		expect(s.calls()).toBe(calls);
	});

	it("never overlaps ticks", async () => {
		let active = 0;
		let maxActive = 0;
		const communication = {
			campaigns: {
				processDue: async () => {
					active += 1;
					maxActive = Math.max(maxActive, active);
					await Bun.sleep(20);
					active -= 1;
					return { sent: [], failed: [] };
				},
			},
		} as unknown as Parameters<
			typeof startCampaignScheduler
		>[0]["communication"];
		const stop = startCampaignScheduler({
			communication,
			intervalMs: 2,
			logger: { info: () => {}, error: () => {} },
		});
		await Bun.sleep(60);
		stop();
		expect(maxActive).toBe(1);
	});
});
