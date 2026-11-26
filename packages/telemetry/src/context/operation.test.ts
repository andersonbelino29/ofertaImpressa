import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import type { DrainContext } from "evlog";
import { telemetryPlugin } from "../plugin/telemetry.plugin";
import { useInMemoryTracing } from "../testing/in-memory-tracing";
import { trackOperation } from "./operation";

const tracing = useInMemoryTracing();
const drained: DrainContext[] = [];

const app = new Elysia()
	.use(
		telemetryPlugin({
			serviceName: "op-test",
			drain: (ctx) => void drained.push(ctx),
		}),
	)
	.get("/ok", () =>
		trackOperation(
			"store.create",
			{ storeCode: "L1" },
			async () => ({ id: "s-1" }),
			(r) => ({
				storeId: r.id,
			}),
		),
	)
	.get("/fail", () =>
		trackOperation("store.create", {}, async () => {
			throw new Error("nope");
		}),
	);

const flush = () => new Promise((resolve) => setTimeout(resolve, 30));
const lastEvent = () => drained.at(-1)?.event as Record<string, unknown>;

describe("trackOperation", () => {
	it("puts operation, fields and outcome on the wide event and the span", async () => {
		tracing.reset();
		await app.handle(new Request("http://localhost/ok"));
		await flush();
		expect(lastEvent()).toMatchObject({
			operation: "store.create",
			storeCode: "L1",
			storeId: "s-1",
			outcome: "success",
		});
		expect(
			tracing
				.spans()
				.some((s) => s.attributes["app.operation"] === "store.create"),
		).toBe(true);
	});

	it("marks a failure and rethrows", async () => {
		const res = await app.handle(new Request("http://localhost/fail"));
		await flush();
		expect(res.status).toBe(500);
		expect(lastEvent()).toMatchObject({
			operation: "store.create",
			outcome: "failure",
		});
	});

	it("works outside a request", async () => {
		expect(await trackOperation("job.run", {}, async () => 1)).toBe(1);
	});
});
