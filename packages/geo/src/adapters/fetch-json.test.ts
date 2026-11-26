import { describe, expect, it } from "bun:test";
import { fetchJson } from "./fetch-json";

describe("fetchJson", () => {
	it("returns the parsed body", async () => {
		const result = await fetchJson(
			async () => Response.json({ a: 1 }),
			"http://x",
			100,
		);
		expect(result).toEqual({ ok: true, body: { a: 1 } });
	});

	it("is an error for a non-2xx status or a body that isn't JSON", async () => {
		expect(
			await fetchJson(
				async () => new Response("no", { status: 500 }),
				"http://x",
				100,
			),
		).toEqual({
			ok: false,
			reason: "error",
		});
		expect(
			await fetchJson(async () => new Response("<html>"), "http://x", 100),
		).toEqual({
			ok: false,
			reason: "error",
		});
	});

	it("is a timeout when the request takes longer than the limit", async () => {
		const slow = (_url: string, init?: RequestInit) =>
			new Promise<Response>((_, reject) => {
				init?.signal?.addEventListener("abort", () =>
					reject(init.signal?.reason),
				);
			});
		expect(await fetchJson(slow, "http://x", 10)).toEqual({
			ok: false,
			reason: "timeout",
		});
	});

	it("is an error when the request fails", async () => {
		const down = async () => {
			throw new TypeError("fetch failed");
		};
		expect(await fetchJson(down, "http://x", 100)).toEqual({
			ok: false,
			reason: "error",
		});
	});
});
