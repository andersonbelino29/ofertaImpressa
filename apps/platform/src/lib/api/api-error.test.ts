import { describe, expect, it } from "vitest";
import { ApiError, apiErrorFrom, networkError } from "./api-error";

const sent = { requestId: "sent-req", traceId: "sent-trace" };

describe("apiErrorFrom", () => {
	it("reads a Problem with its field errors and support code", async () => {
		const response = new Response(
			JSON.stringify({
				code: "conflict",
				title: "Store code already in use",
				status: 409,
				fix: "Choose another code",
				errors: [{ path: "code", message: "taken", code: "taken" }],
				requestId: "req-1",
				traceId: "trace-1",
			}),
			{ status: 409 },
		);
		const error = await apiErrorFrom(response, sent);
		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({
			status: 409,
			code: "conflict",
			fix: "Choose another code",
			message: "Store code already in use",
		});
		expect(error.fieldErrors()).toEqual({
			code: { path: "code", message: "taken", code: "taken" },
		});
		expect(error.supportCode).toBe("req-1 · trace-1");
		expect(error.isForbidden).toBe(false);
	});

	it("falls back to the response headers, then to what was sent", async () => {
		const withHeaders = new Response(
			JSON.stringify({ code: "forbidden", title: "No", status: 403 }),
			{
				status: 403,
				headers: { "x-request-id": "hdr-req", "x-trace-id": "hdr-trace" },
			},
		);
		const error = await apiErrorFrom(withHeaders, sent);
		expect(error.supportCode).toBe("hdr-req · hdr-trace");
		expect(error.isForbidden).toBe(true);
	});

	it("builds an internal error for a non-Problem 5xx body", async () => {
		const error = await apiErrorFrom(
			new Response("<html>", { status: 502, statusText: "Bad Gateway" }),
			sent,
		);
		expect(error).toMatchObject({
			code: "internal",
			status: 502,
			message: "Bad Gateway",
			requestId: "sent-req",
		});
	});

	it("uses unknown for a non-Problem 4xx and a default title", async () => {
		const error = await apiErrorFrom(new Response("", { status: 418 }), sent);
		expect(error).toMatchObject({ code: "unknown", message: "Request failed" });
	});

	it("keeps the first error of each field", () => {
		const error = new ApiError({
			code: "invalid_input",
			title: "x",
			status: 400,
			errors: [
				{ path: "name", message: "a" },
				{ path: "name", message: "b" },
			],
		});
		expect(error.fieldErrors().name?.message).toBe("a");
		expect(error.supportCode).toBe("");
	});
});

describe("networkError", () => {
	it("is status 0 with what was sent", () => {
		expect(networkError(sent)).toMatchObject({
			status: 0,
			code: "network_error",
			supportCode: "sent-req · sent-trace",
		});
	});
});
