import { describe, expect, it } from "bun:test";
import { startSysmoSync } from "./sysmo-sync";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("startSysmoSync", () => {
	it("runs ready organizations in parallel on the first tick", async () => {
		const ran: string[] = [];
		const stop = startSysmoSync({
			intervalMs: 60_000,
			requestIntervalMs: 60_000,
			listReady: async () => [
				{ organizationId: "a", syncRequestedAt: null },
				{ organizationId: "b", syncRequestedAt: null },
			],
			syncOrganization: async (organizationId) => {
				ran.push(organizationId);
				return {
					organizationId,
					created: 1,
					updated: 0,
					skipped: 0,
					warning: null,
				};
			},
			logger: { info() {}, error() {} },
		});
		await sleep(30);
		stop();
		expect(ran.sort()).toEqual(["a", "b"]);
	});

	it("does not start the same organization twice while it is still syncing", async () => {
		let release: (() => void) | undefined;
		const hold = new Promise<void>((resolve) => {
			release = resolve;
		});
		let starts = 0;
		const stop = startSysmoSync({
			intervalMs: 10,
			requestIntervalMs: 60_000,
			listReady: async () => [{ organizationId: "a", syncRequestedAt: null }],
			syncOrganization: async (organizationId) => {
				starts += 1;
				await hold;
				return {
					organizationId,
					created: 0,
					updated: 0,
					skipped: 0,
					warning: null,
				};
			},
			logger: { info() {}, error() {} },
		});
		await sleep(45);
		expect(starts).toBe(1);
		release?.();
		await sleep(20);
		stop();
	});

	it("on the request tick, only syncs organizations with syncRequestedAt", async () => {
		const requestRuns: string[] = [];
		let tick = 0;
		const stop = startSysmoSync({
			intervalMs: 60_000,
			requestIntervalMs: 15,
			listReady: async () => {
				tick += 1;
				return [
					{
						organizationId: "a",
						syncRequestedAt: tick > 1 ? new Date() : null,
					},
					{ organizationId: "b", syncRequestedAt: null },
				];
			},
			syncOrganization: async (organizationId) => {
				if (tick > 1) requestRuns.push(organizationId);
				return {
					organizationId,
					created: 0,
					updated: 0,
					skipped: 0,
					warning: null,
				};
			},
			logger: { info() {}, error() {} },
		});
		await sleep(50);
		stop();
		expect(requestRuns).toContain("a");
		expect(requestRuns).not.toContain("b");
	});

	it("logs when listing or syncing fails", async () => {
		const errors: string[] = [];
		const stopList = startSysmoSync({
			intervalMs: 60_000,
			requestIntervalMs: 60_000,
			listReady: async () => {
				throw new Error("db down");
			},
			syncOrganization: async () => {
				throw new Error("should not run");
			},
			logger: {
				info() {},
				error(_message, fields) {
					errors.push(String(fields?.error));
				},
			},
		});
		await sleep(20);
		stopList();
		expect(errors).toContain("db down");

		const stopSync = startSysmoSync({
			intervalMs: 60_000,
			requestIntervalMs: 60_000,
			listReady: async () => [{ organizationId: "a", syncRequestedAt: null }],
			syncOrganization: async () => {
				throw new Error("sysmo timeout");
			},
			logger: {
				info() {},
				error(_message, fields) {
					errors.push(String(fields?.error));
				},
			},
		});
		await sleep(20);
		stopSync();
		expect(errors).toContain("sysmo timeout");
	});
});
