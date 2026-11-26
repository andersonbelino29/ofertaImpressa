import { ApiError, apiErrorFrom, networkError } from "./api-error";
import { newRequestId, newTraceparent, traceIdOf } from "./trace-context";

export type QueryValue =
	| string
	| number
	| boolean
	| null
	| undefined
	| string[];
export type Query = Record<string, QueryValue>;

export type Envelope<T> = {
	data: T;
	meta: { requestId: string; traceId?: string };
};
export type ListEnvelope<T> = Envelope<T[]> & {
	meta: {
		page: { limit: number; nextCursor: string | null; hasMore: boolean };
	};
};

type RequestOptions = {
	query?: Query;
	body?: unknown;
	/** Multipart body (uploads); the browser sets the boundary header. */
	form?: FormData;
	signal?: AbortSignal;
};

/** `status=active,inactive`: repeated values as CSV; empty values are left out. */
export function toSearchParams(query: Query = {}): URLSearchParams {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value === undefined || value === null || value === "") continue;
		if (Array.isArray(value)) {
			if (value.length > 0) params.set(key, value.join(","));
		} else {
			params.set(key, String(value));
		}
	}
	return params;
}

/**
 * Fetch wrapper for the OfertaHub APIs: session cookie (`credentials: include`),
 * a fresh `traceparent` and `x-request-id` per call (so one click is one
 * trace in Tempo), JSON in/out and Problem → `ApiError`.
 */
export function createApiClient(
	baseUrl: string,
	fetchFn: typeof fetch = (...args) => fetch(...args),
) {
	const url = (path: string, query?: Query) => {
		const search = toSearchParams(query).toString();
		return `${baseUrl.replace(/\/$/, "")}${path}${search ? `?${search}` : ""}`;
	};

	async function send(
		method: string,
		path: string,
		options: RequestOptions = {},
	) {
		const traceparent = newTraceparent();
		const sent = { requestId: newRequestId(), traceId: traceIdOf(traceparent) };
		const headers: Record<string, string> = {
			accept: "application/json",
			traceparent,
			"x-request-id": sent.requestId,
		};
		if (options.body !== undefined)
			headers["content-type"] = "application/json";
		let response: Response;
		try {
			response = await fetchFn(url(path, options.query), {
				method,
				headers,
				credentials: "include",
				body:
					options.form ??
					(options.body === undefined
						? undefined
						: JSON.stringify(options.body)),
				signal: options.signal,
			});
		} catch (error) {
			if ((error as Error)?.name === "AbortError") throw error;
			throw networkError(sent);
		}
		if (!response.ok) throw await apiErrorFrom(response, sent);
		return response;
	}

	async function json<T>(
		method: string,
		path: string,
		options?: RequestOptions,
	) {
		const response = await send(method, path, options);
		return (await response.json()) as T;
	}

	return {
		url,
		get: <T>(path: string, options?: RequestOptions) =>
			json<T>("GET", path, options),
		post: <T>(path: string, body?: unknown) => json<T>("POST", path, { body }),
		/** POST whose body is read by the caller (newline-delimited progress). */
		postOpen: (path: string, body?: unknown) => send("POST", path, { body }),
		patch: <T>(path: string, body: unknown) => json<T>("PATCH", path, { body }),
		put: <T>(path: string, body: unknown) => json<T>("PUT", path, { body }),
		/** DELETE answering 204 (no body). */
		async delete(path: string): Promise<void> {
			await send("DELETE", path);
		},
		/** Multipart upload (files: logos, spreadsheets, PDF reports). */
		upload: <T>(path: string, form: FormData) =>
			json<T>("POST", path, { form }),
		/** Authenticated file download (keeps the trace headers); returns the blob. */
		async blob(path: string, query?: Query): Promise<Blob> {
			const response = await send("GET", path, { query });
			return response.blob();
		},
	};
}

export type ApiClient = ReturnType<typeof createApiClient>;

export { ApiError };
