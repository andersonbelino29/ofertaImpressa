import { describe, expect, it } from "bun:test";
import { useInMemoryTracing } from "../testing/in-memory-tracing";
import { span } from "../traces/tracer";
import {
	createEvlogEventPublisher,
	type PublishedEvent,
} from "./evlog-event-publisher";

useInMemoryTracing();

describe("createEvlogEventPublisher", () => {
	it("sends the event with time and the active trace context", async () => {
		const sent: PublishedEvent[] = [];
		const events = createEvlogEventPublisher({
			sink: (e) => {
				sent.push(e);
			},
			now: () => new Date("2025-08-10T12:00:00.000Z"),
		});
		await span("producer", async () => {
			await events.publish("store.created", "org-1", { storeId: "s-1" });
		});
		expect(sent[0]).toMatchObject({
			type: "store.created",
			organizationId: "org-1",
			payload: { storeId: "s-1" },
			occurredAt: "2025-08-10T12:00:00.000Z",
		});
		expect(sent[0]?.trace.traceparent).toMatch(
			/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/,
		);
	});

	it("logs through evlog by default", async () => {
		const events = createEvlogEventPublisher();
		await expect(
			events.publish("network.created", "org-1", {}),
		).resolves.toBeUndefined();
	});
});
