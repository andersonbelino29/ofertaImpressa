import { describe, expect, it } from "vitest";
import { newRequestId, newTraceparent, traceIdOf } from "./trace-context";

describe("trace context", () => {
	it("creates a sampled W3C traceparent with a fresh trace each time", () => {
		const a = newTraceparent();
		expect(a).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
		expect(traceIdOf(a)).not.toBe(traceIdOf(newTraceparent()));
	});

	it("creates request ids accepted by the API (^[A-Za-z0-9._-]{1,64}$)", () => {
		expect(newRequestId()).toMatch(/^[A-Za-z0-9._-]{1,64}$/);
	});

	it("reads the trace id of a traceparent", () => {
		expect(
			traceIdOf("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"),
		).toBe("4bf92f3577b34da6a3ce929d0e0e4736");
		expect(traceIdOf("bad")).toBe("");
	});
});
