import { describe, expect, it } from "bun:test";
import { buildTestApp, call } from "../testing/test-app";

type Ready = {
	data: {
		status: string;
		checks: Record<string, { status: string; error?: string }>;
	};
};

describe("health routes", () => {
	it("GET /health reports liveness", async () => {
		const res = await call(buildTestApp(), "/health");
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({
			data: { status: "ok", service: "test-api", version: "1.2.3" },
		});
	});

	it("GET /ready is 200 when every check passes", async () => {
		const res = await call(buildTestApp(), "/ready");
		expect(res.status).toBe(200);
		const body = (await res.json()) as Ready;
		expect(body.data.status).toBe("ok");
		expect(body.data.checks.db?.status).toBe("ok");
	});

	it("GET /ready is 503 when a check times out", async () => {
		const res = await call(buildTestApp({ failingCheck: true }), "/ready");
		expect(res.status).toBe(503);
		const body = (await res.json()) as Ready;
		expect(body.data.status).toBe("degraded");
		expect(body.data.checks.redis).toMatchObject({
			status: "error",
			error: "timeout",
		});
		expect(body.data.checks.db?.status).toBe("ok");
	});
});
