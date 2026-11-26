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

export const list = <T>(items: T[], nextCursor: string | null = null) =>
	json({
		data: items,
		meta: {
			requestId: "req-1",
			traceId: "trace-1",
			page: { limit: 12, nextCursor, hasMore: nextCursor !== null },
		},
	});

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

/**
 * Global `fetch` answering by method + path (regex on the pathname). Every
 * request is recorded; unmatched ones fail the test with a 599.
 */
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
	return {
		requests,
		on(key: string, handler: Handler) {
			const [method = "GET", path = ""] = key.split(" ");
			table.unshift({ method, pattern: new RegExp(`^${path}$`), handler });
		},
		last: (method: string, path: RegExp) =>
			[...requests]
				.reverse()
				.find((r) => r.method === method && path.test(r.url.pathname)),
	};
}

/** `/v1/me` with the permissions of a role. */
export const ME = {
	owner: {
		kind: "user",
		organizationId: "org-1",
		role: "owner",
		permissions: {
			store: ["create", "read", "update", "delete"],
			network: ["create", "read", "update", "delete"],
			member: ["read"],
		},
		user: { id: "u-1", name: "Owner", email: "owner@acme.com", image: null },
	},
	member: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: { store: ["read"], network: ["read"], member: ["read"] },
		user: { id: "u-2", name: "Member", email: "member@acme.com", image: null },
	},
	none: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: {},
		user: { id: "u-3", name: "Nobody", email: "x@acme.com", image: null },
	},
} as const;
