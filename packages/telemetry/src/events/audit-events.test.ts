import { describe, expect, it } from "bun:test";
import type { AuditInput } from "evlog";
import { als } from "../context/request-context";
import { auditAction, auditChanges, auditEvents } from "./audit-events";

function setup() {
	const published: string[] = [];
	const audits: AuditInput[] = [];
	const events = auditEvents(
		{ publish: (type: string) => void published.push(type) },
		{ audit: (a) => audits.push(a) },
	);
	return { events, published, audits };
}

describe("auditAction", () => {
	it.each([
		["store.created", "store.create"],
		["store.updated", "store.update"],
		["store.deleted", "store.delete"],
		["store.status_changed", "store.change_status"],
		["sale.registered", "sale.registered"],
		["ping", "ping."],
	])("%s → %s", (type, action) => {
		expect(auditAction(type)).toBe(action);
	});
});

describe("auditChanges", () => {
	it("splits field changes into before/after", () => {
		expect(
			auditChanges(
				{ storeId: "s", changes: { name: { from: "a", to: "b" } } },
				"store",
			),
		).toEqual({
			before: { name: "a" },
			after: { name: "b" },
		});
	});

	it("turns from/to into a status change", () => {
		expect(
			auditChanges({ storeId: "s", from: "active", to: "inactive" }, "store"),
		).toEqual({
			before: { status: "active" },
			after: { status: "inactive" },
		});
	});

	it("keeps the payload without the id as `after` for creations", () => {
		expect(auditChanges({ storeId: "s", format: "mall" }, "store")).toEqual({
			after: { format: "mall" },
		});
	});
});

describe("auditEvents", () => {
	it("publishes, then audits with the target and a system actor outside requests", async () => {
		const { events, published, audits } = setup();
		await events.publish("network.created", "org-1", {
			networkId: "n-1",
			type: "own",
		});
		expect(published).toEqual(["network.created"]);
		expect(audits[0]).toMatchObject({
			action: "network.create",
			actor: { type: "system", id: "worker" },
			target: { type: "network", id: "n-1", organizationId: "org-1" },
			outcome: "success",
			changes: { after: { type: "own" } },
		});
	});

	it("takes the actor from the request context (user, then API key)", async () => {
		const { events, audits } = setup();
		await als.run({ requestId: "r", userId: "u-1" }, () =>
			events.publish("store.updated", "o", { storeId: "s", changes: {} }),
		);
		await als.run({ requestId: "r", apiKeyId: "k-1" }, () =>
			events.publish("store.updated", "o", { storeId: "s", changes: {} }),
		);
		expect(audits.map((a) => a.actor)).toEqual([
			{ type: "user", id: "u-1" },
			{ type: "api", id: "k-1" },
		]);
	});

	it("never fails the publish when audit throws", async () => {
		const events = auditEvents(
			{ publish: () => {} },
			{
				audit: () => {
					throw new Error("drain down");
				},
			},
		);
		await expect(events.publish("x.created", "o", {})).resolves.toBeUndefined();
	});

	it("works without options", async () => {
		const events = auditEvents({ publish: () => {} });
		await expect(events.publish("x.created", "o", {})).resolves.toBeUndefined();
	});
});
