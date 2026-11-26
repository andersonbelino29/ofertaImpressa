import { vi } from "vitest";

export type MockRequest = {
	method: string;
	url: URL;
	headers: Headers;
	body: unknown;
};

type Handler = (request: MockRequest) => Response | Promise<Response>;
type Route = { method: string; pattern: RegExp; handler: Handler };

export const json = (
	body: unknown,
	status = 200,
	headers: Record<string, string> = {},
) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json", ...headers },
	});

export const ok = <T>(data: T) =>
	json({ data, meta: { requestId: "req-1", traceId: "trace-1" } });

export const problem = (
	status: number,
	code: string,
	extra: Record<string, unknown> = {},
) =>
	json(
		{
			type: `https://docs.ofertahub.com/errors/${code}`,
			code,
			title: code,
			status,
			requestId: "req-err",
			traceId: "trace-err",
			...extra,
		},
		status,
		{ "content-type": "application/problem+json" },
	);

/** Global `fetch` answering by method + path (regex on the pathname). */
export function mockFetch(routes: Record<string, Handler> = {}) {
	const table: Route[] = Object.entries(routes).map(([key, handler]) => {
		const [method = "GET", path = ""] = key.split(" ");
		return { method, pattern: new RegExp(`^${path}$`), handler };
	});
	const requests: MockRequest[] = [];
	const fetchMock = vi.fn(
		async (input: RequestInfo | URL, init: RequestInit = {}) => {
			const url = new URL(String(input));
			const request: MockRequest = {
				method: init.method ?? "GET",
				url,
				headers: new Headers(init.headers),
				body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
			};
			requests.push(request);
			const route = table.find(
				(r) => r.method === request.method && r.pattern.test(url.pathname),
			);
			if (!route)
				return json(
					{
						code: "unmocked",
						title: `${request.method} ${url.pathname}`,
						status: 599,
					},
					599,
				);
			return route.handler(request);
		},
	);
	vi.stubGlobal("fetch", fetchMock);
	return { requests };
}

/** Minimal SessionApi backed by the global fetch mock. */
export function sessionApiFromFetch(base = "http://api.test") {
	const origin = base.replace(/\/$/, "");
	return {
		get: async <T>(
			path: string,
			opts?: { query?: Record<string, unknown> },
		) => {
			const url = new URL(path, origin);
			if (opts?.query) {
				for (const [key, value] of Object.entries(opts.query)) {
					if (value !== undefined && value !== null)
						url.searchParams.set(key, String(value));
				}
			}
			const response = await fetch(url);
			return (await response.json()) as { data: T };
		},
		post: async <T>(path: string, body?: unknown) => {
			const response = await fetch(new URL(path, origin), {
				method: "POST",
				headers: {
					"content-type": "application/json",
					accept: "application/json",
				},
				body: body === undefined ? undefined : JSON.stringify(body),
			});
			return (await response.json()) as { data: T };
		},
	};
}
