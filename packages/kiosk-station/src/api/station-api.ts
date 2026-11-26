import type { StationCredentials } from "../model/credentials";
import type {
	JourneyInput,
	PrintStatus,
	RecordedJourney,
	StationSnapshot,
} from "../types";
import { apiErrorFrom, networkError } from "./api-error";
import { newRequestId, newTraceparent, traceIdOf } from "./trace-context";

export const DEFAULT_STATION_BASE_URL = "http://localhost:3000";

type Envelope<T> = {
	data: T;
	meta?: { requestId?: string; traceId?: string };
};

export type StationActivation = {
	kioskId: string;
	kioskName: string;
	storeName: string;
};

export type PrintStatusResult = { journeyId: string; printStatus: PrintStatus };

/** What the runtime needs, whether a paired station or an admin simulation. */
export type RuntimeAdapter = {
	mode: "station" | "preview";
	/** Cache key of the snapshot (one per device or simulated store/kiosk). */
	key: string;
	loadSnapshot(): Promise<StationSnapshot>;
	record(input: JourneyInput): Promise<RecordedJourney>;
	reportPrint(journeyId: string, status: PrintStatus): Promise<unknown>;
};

export type SessionApi = {
	get<T>(
		path: string,
		opts?: { query?: Record<string, unknown> },
	): Promise<{ data: T }>;
	post<T>(path: string, body?: unknown): Promise<{ data: T }>;
};

/**
 * Station calls: the device credential goes in `x-station-id` +
 * `x-station-secret` (no cookies), with the trace headers of every call.
 */
export function createStationApi(
	baseUrl: string = DEFAULT_STATION_BASE_URL,
	fetchFn: typeof fetch = (...args) => fetch(...args),
) {
	async function send<T>(
		method: string,
		path: string,
		options: { body?: unknown; credentials?: StationCredentials } = {},
	): Promise<T> {
		const traceparent = newTraceparent();
		const sent = { requestId: newRequestId(), traceId: traceIdOf(traceparent) };
		const headers: Record<string, string> = {
			accept: "application/json",
			traceparent,
			"x-request-id": sent.requestId,
		};
		if (options.body !== undefined)
			headers["content-type"] = "application/json";
		if (options.credentials) {
			headers["x-station-id"] = options.credentials.installationId;
			headers["x-station-secret"] = options.credentials.secret;
		}
		let response: Response;
		try {
			response = await fetchFn(`${baseUrl.replace(/\/$/, "")}${path}`, {
				method,
				headers,
				credentials: "omit",
				body:
					options.body === undefined ? undefined : JSON.stringify(options.body),
			});
		} catch {
			throw networkError(sent);
		}
		if (!response.ok) throw await apiErrorFrom(response, sent);
		return ((await response.json()) as Envelope<T>).data;
	}

	return {
		activate: (input: {
			code: string;
			installationId: string;
			secret: string;
		}) =>
			send<StationActivation>("POST", "/v1/station/activate", { body: input }),
		snapshot: (credentials: StationCredentials, version = "web") =>
			send<StationSnapshot>(
				"GET",
				`/v1/station/snapshot?version=${encodeURIComponent(version)}`,
				{ credentials },
			),
		recordJourney: (credentials: StationCredentials, input: JourneyInput) =>
			send<RecordedJourney>("POST", "/v1/station/journeys", {
				credentials,
				body: input,
			}),
		reportPrintStatus: (
			credentials: StationCredentials,
			journeyId: string,
			status: PrintStatus,
		) =>
			send<PrintStatusResult>(
				"POST",
				`/v1/station/journeys/${journeyId}/print-status`,
				{ credentials, body: { status } },
			),
	};
}

export function stationAdapter(
	credentials: StationCredentials,
	api: ReturnType<typeof createStationApi>,
	options: { version?: string } = {},
): RuntimeAdapter {
	const version = options.version ?? "web";
	return {
		mode: "station",
		key: `station:${credentials.installationId}`,
		loadSnapshot: () => api.snapshot(credentials, version),
		record: (input) => api.recordJourney(credentials, input),
		reportPrint: (journeyId, status) =>
			api.reportPrintStatus(credentials, journeyId, status),
	};
}

/** Admin simulation (session cookie, `kiosk:read`). */
export function simulationAdapter(
	scope: { storeId: string; kioskId?: string | null },
	apiClient: SessionApi,
): RuntimeAdapter {
	const kioskId = scope.kioskId || undefined;
	return {
		mode: "preview",
		key: `preview:${scope.storeId}:${kioskId ?? ""}`,
		loadSnapshot: () =>
			apiClient
				.get<StationSnapshot>("/v1/kiosks/simulation/snapshot", {
					query: { storeId: scope.storeId, kioskId },
				})
				.then((body) => body.data),
		record: (input) =>
			apiClient
				.post<RecordedJourney>("/v1/kiosks/simulation/journeys", {
					...input,
					storeId: scope.storeId,
					kioskId,
				})
				.then((body) => body.data),
		reportPrint: (journeyId, status) =>
			apiClient
				.post<PrintStatusResult>(
					`/v1/kiosks/simulation/journeys/${journeyId}/print-status`,
					{ status, storeId: scope.storeId, kioskId },
				)
				.then((body) => body.data),
	};
}
