import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient, toSearchParams } from "./api-client";

function client(response: Response | Error | DOMException) {
	const fetchFn = vi.fn(async () => {
		if (!(response instanceof Response)) throw response;
		return response;
	});
	return {
		api: createApiClient(
			"http://api.test/",
			fetchFn as unknown as typeof fetch,
		),
		fetchFn,
	};
}

const callOf = (fetchFn: ReturnType<typeof vi.fn>) =>
	fetchFn.mock.calls[0] as unknown as [string, RequestInit];

describe("toSearchParams", () => {
	it("joins arrays as CSV and drops empty values", () => {
		expect(
			toSearchParams({
				status: ["active", "inactive"],
				empty: [],
				search: "",
				none: undefined,
				nil: null,
				limit: 12,
				flag: false,
			}).toString(),
		).toBe("status=active%2Cinactive&limit=12&flag=false");
	});
});

describe("createApiClient", () => {
	it("sends credentials, traceparent, x-request-id and JSON", async () => {
		const { api, fetchFn } = client(
			new Response(JSON.stringify({ data: 1 }), { status: 200 }),
		);
		const body = await api.post<{ data: number }>("/v1/stores", { name: "x" });
		expect(body).toEqual({ data: 1 });
		const [url, init] = callOf(fetchFn);
		expect(url).toBe("http://api.test/v1/stores");
		expect(init.method).toBe("POST");
		expect(init.credentials).toBe("include");
		const headers = init.headers as Record<string, string>;
		expect(headers.traceparent).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
		expect(headers["x-request-id"]).toBeTruthy();
		expect(headers["content-type"]).toBe("application/json");
		expect(init.body).toBe(JSON.stringify({ name: "x" }));
	});

	it("puts the query string on GET and no body", async () => {
		const { api, fetchFn } = client(new Response("{}", { status: 200 }));
		await api.get("/v1/stores", { query: { status: ["active"], limit: 12 } });
		const [url, init] = callOf(fetchFn);
		expect(url).toBe("http://api.test/v1/stores?status=active&limit=12");
		expect(init.body).toBeUndefined();
		expect(
			(init.headers as Record<string, string>)["content-type"],
		).toBeUndefined();
	});

	it("supports PATCH, PUT and blob downloads", async () => {
		const patch = client(new Response("{}", { status: 200 }));
		await patch.api.patch("/x", { a: 1 });
		expect(callOf(patch.fetchFn)[1].method).toBe("PATCH");
		const put = client(new Response("{}", { status: 200 }));
		await put.api.put("/x", { a: 1 });
		expect(callOf(put.fetchFn)[1].method).toBe("PUT");
		const del = client(new Response(null, { status: 204 }));
		await expect(del.api.delete("/v1/stores/1")).resolves.toBeUndefined();
		expect(callOf(del.fetchFn)[1].method).toBe("DELETE");
		const csv = client(new Response("a;b", { status: 200 }));
		const blob = await csv.api.blob("/v1/stores/export.csv", { state: ["SP"] });
		expect(await blob.text()).toBe("a;b");
		expect(callOf(csv.fetchFn)[0]).toBe(
			"http://api.test/v1/stores/export.csv?state=SP",
		);
	});

	it("uploads multipart forms without forcing a content type", async () => {
		const { api, fetchFn } = client(
			new Response('{"data":1}', { status: 200 }),
		);
		const form = new FormData();
		form.set("file", new Blob(["x"]), "logo.png");
		expect(await api.upload("/v1/uploads/logos", form)).toEqual({ data: 1 });
		const [url, init] = callOf(fetchFn);
		expect(url).toBe("http://api.test/v1/uploads/logos");
		expect(init.method).toBe("POST");
		expect(init.body).toBe(form);
		expect(
			(init.headers as Record<string, string>)["content-type"],
		).toBeUndefined();
	});

	it("throws ApiError for a Problem response", async () => {
		const { api } = client(
			new Response(
				JSON.stringify({
					code: "not_found",
					title: "Store not found",
					status: 404,
				}),
				{ status: 404 },
			),
		);
		await expect(api.get("/v1/stores/1")).rejects.toMatchObject({
			code: "not_found",
			status: 404,
		});
	});

	it("turns a failed request into network_error, with the sent trace as support code", async () => {
		const { api } = client(new TypeError("Failed to fetch"));
		const error = (await api.get("/x").catch((e) => e)) as ApiError;
		expect(error).toBeInstanceOf(ApiError);
		expect(error.code).toBe("network_error");
		expect(error.traceId).toMatch(/^[0-9a-f]{32}$/);
	});

	it("rethrows an aborted request as is", async () => {
		const abort = new DOMException("aborted", "AbortError");
		const { api } = client(abort);
		await expect(api.get("/x")).rejects.toBe(abort);
	});

	it("builds absolute URLs", () => {
		const { api } = client(new Response("{}"));
		expect(api.url("/v1/x", { a: "1" })).toBe("http://api.test/v1/x?a=1");
	});
});
