import { beforeEach, describe, expect, it } from "bun:test";
import { context, SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";
import { Elysia } from "elysia";
import type { DrainContext } from "evlog";
import { useLogger } from "evlog/elysia";
import { identifyRequest } from "../context/identify";
import { getRequestContext } from "../context/request-context";
import { useInMemoryTracing } from "../testing/in-memory-tracing";
import { extractTraceContext, injectTraceContext } from "../traces/propagation";
import { span } from "../traces/tracer";
import { telemetryPlugin } from "./telemetry.plugin";

const tracing = useInMemoryTracing();
const drained: DrainContext[] = [];

const app = new Elysia()
	.use(
		telemetryPlugin({
			serviceName: "test-api",
			drain: (ctx) => {
				drained.push(ctx);
			},
		}),
	)
	.get("/stores/:id", async () => {
		await span("load-store", async () => "ok");
		return { ok: true };
	})
	.get("/whoami", () => {
		identifyRequest({
			userId: "u_1",
			organizationId: "org_1",
			authKind: "user",
		});
		return getRequestContext();
	})
	.get("/boom", () => {
		throw new Error("kaboom");
	})
	.get("/secret", () => {
		useLogger().set({
			login: { email: "a@b.co", password: "hunter2-hunter2" },
		});
		return "ok";
	})
	.get("/health", () => "ok");

const flush = () => new Promise((resolve) => setTimeout(resolve, 30));
const get = async (path: string, headers: Record<string, string> = {}) => {
	const res = await app.handle(
		new Request(`http://localhost${path}`, { headers }),
	);
	await flush();
	return res;
};
const serverSpans = () =>
	tracing.spans().filter((s) => s.kind === SpanKind.SERVER);

beforeEach(() => {
	tracing.reset();
	drained.length = 0;
});

describe("telemetryPlugin", () => {
	it("creates one SERVER span per request named after the route template", async () => {
		const res = await get("/stores/8f3a");
		expect(res.status).toBe(200);

		const [server] = serverSpans();
		expect(serverSpans()).toHaveLength(1);
		expect(server?.name).toBe("GET /stores/:id");
		expect(server?.attributes["http.route"]).toBe("/stores/:id");
		expect(server?.attributes["http.response.status_code"]).toBe(200);

		const child = tracing.spans().find((s) => s.name === "load-store");
		expect(child?.parentSpanContext?.spanId).toBe(server?.spanContext().spanId);
		expect(res.headers.get("x-trace-id")).toBe(
			server?.spanContext().traceId ?? null,
		);
	});

	it("continues an incoming traceparent", async () => {
		const traceId = "4bf92f3577b34da6a3ce929d0e0e4736";
		await get("/stores/1", {
			traceparent: `00-${traceId}-00f067aa0ba902b7-01`,
		});
		const [server] = serverSpans();
		expect(server?.spanContext().traceId).toBe(traceId);
		expect(server?.parentSpanContext?.spanId).toBe("00f067aa0ba902b7");
	});

	it("marks the request span as ERROR when the handler throws", async () => {
		const res = await get("/boom");
		expect(res.status).toBe(500);
		const [server] = serverSpans();
		expect(server?.status.code).toBe(SpanStatusCode.ERROR);
		expect(server?.events.some((e) => e.name === "exception")).toBe(true);
		expect(res.headers.get("x-request-id")).toBeTruthy();
		expect(res.headers.get("x-trace-id")).toBe(
			server?.spanContext().traceId ?? null,
		);
	});

	it("accepts safe x-request-id values and replaces unsafe ones", async () => {
		const ok = await get("/stores/1", { "x-request-id": "req-123_abc.9" });
		expect(ok.headers.get("x-request-id")).toBe("req-123_abc.9");

		const injected = await get("/stores/1", {
			"x-request-id": "evil id; drop table",
		});
		expect(injected.headers.get("x-request-id")).not.toBe(
			"evil id; drop table",
		);
		expect(injected.headers.get("x-request-id")).toMatch(
			/^[A-Za-z0-9._-]{1,64}$/,
		);

		const huge = await get("/stores/1", { "x-request-id": "a".repeat(65) });
		expect(huge.headers.get("x-request-id")).not.toBe("a".repeat(65));
	});

	it("enriches ALS, span and wide event with identity", async () => {
		const res = await get("/whoami", { "x-request-id": "ctx-1" });
		const body = (await res.json()) as Record<string, string>;
		expect(body.requestId).toBe("ctx-1");
		expect(body.userId).toBe("u_1");

		const [server] = serverSpans();
		expect(server?.attributes["user.id"]).toBe("u_1");
		expect(server?.attributes["organization.id"]).toBe("org_1");

		const event = drained.at(-1)?.event as Record<string, unknown>;
		expect(event.requestId).toBe("ctx-1");
		expect(event.traceId).toBe(server?.spanContext().traceId);
		expect(event.organizationId).toBe("org_1");
		expect(event.userId).toBe("u_1");
	});

	it("redacts sensitive fields from wide events", async () => {
		await get("/secret");
		const serialized = JSON.stringify(drained.at(-1)?.event);
		expect(serialized).not.toContain("hunter2-hunter2");
		expect(serialized).toContain("[REDACTED]");
	});

	it("skips spans and wide events for health probes", async () => {
		const res = await get("/health");
		expect(res.status).toBe(200);
		expect(serverSpans()).toHaveLength(0);
		expect(drained).toHaveLength(0);
		expect(res.headers.get("x-request-id")).toBeTruthy();
	});
});

describe("trace propagation helpers", () => {
	it("round-trips the active context through a message carrier", () => {
		const parent = tracing.tracer.startSpan("producer");
		const carrier = context.with(trace.setSpan(context.active(), parent), () =>
			injectTraceContext(),
		);
		parent.end();
		expect(carrier.traceparent).toContain(parent.spanContext().traceId);

		const extracted = trace.getSpanContext(extractTraceContext(carrier));
		expect(extracted?.traceId).toBe(parent.spanContext().traceId);
	});
});
