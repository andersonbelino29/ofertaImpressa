import { describe, expect, it, vi } from "vitest";
import {
	mockFetch,
	ok,
	problem,
	sessionApiFromFetch,
} from "../testing/fetch-mock";
import { ApiError } from "./api-error";
import {
	createStationApi,
	simulationAdapter,
	stationAdapter,
} from "./station-api";

const credentials = { installationId: "inst-1", secret: "a".repeat(64) };
const api = createStationApi("http://api.test/");

describe("station API", () => {
	it("activates without credentials and with trace headers", async () => {
		const mock = mockFetch({
			"POST /v1/station/activate": () =>
				ok({ kioskId: "k", kioskName: "Totem", storeName: "Loja" }),
		});
		expect(await api.activate({ code: "AB", ...credentials })).toEqual({
			kioskId: "k",
			kioskName: "Totem",
			storeName: "Loja",
		});
		const request = mock.requests[0];
		expect(request?.headers.get("x-station-id")).toBeNull();
		expect(request?.headers.get("traceparent")).toMatch(/^00-/);
		expect(request?.headers.get("x-request-id")).toBeTruthy();
		expect(request?.body).toEqual({ code: "AB", ...credentials });
	});

	it("sends the station credential on snapshot, journeys and print status", async () => {
		const mock = mockFetch({
			"GET /v1/station/snapshot": () => ok({ store: { name: "Loja" } }),
			"POST /v1/station/journeys": () => ok({ journeyId: "j" }),
			"POST /v1/station/journeys/j/print-status": () =>
				ok({ journeyId: "j", printStatus: "submitted" }),
		});
		const adapter = stationAdapter(credentials, api);
		expect(adapter).toMatchObject({ mode: "station", key: "station:inst-1" });
		await adapter.loadSnapshot();
		await adapter.record({ id: "j", choice: "no" });
		await adapter.reportPrint("j", "submitted");
		for (const request of mock.requests) {
			expect(request.headers.get("x-station-id")).toBe("inst-1");
			expect(request.headers.get("x-station-secret")).toBe("a".repeat(64));
		}
		expect(mock.requests[0]?.url.searchParams.get("version")).toBe("web");
		expect(mock.requests[2]?.body).toEqual({ status: "submitted" });
	});

	it("turns Problems and network failures into ApiError", async () => {
		mockFetch({
			"GET /v1/station/snapshot": () =>
				problem(401, "unauthenticated", { title: "Estação não autorizada." }),
		});
		const error = await api.snapshot(credentials).catch((e: unknown) => e);
		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({
			status: 401,
			message: "Estação não autorizada.",
		});

		const offline = createStationApi(
			"http://api.test",
			vi.fn(async () => {
				throw new TypeError("offline");
			}),
		);
		await expect(offline.snapshot(credentials)).rejects.toMatchObject({
			code: "network_error",
		});
	});
});

describe("simulationAdapter", () => {
	it("uses the admin simulation endpoints with the store and kiosk", async () => {
		const mock = mockFetch({
			"GET /v1/kiosks/simulation/snapshot": () =>
				ok({ store: { name: "Loja" } }),
			"POST /v1/kiosks/simulation/journeys": () => ok({ journeyId: "j" }),
			"POST /v1/kiosks/simulation/journeys/j/print-status": () =>
				ok({ journeyId: "j", printStatus: "unknown" }),
		});
		const sessionApi = sessionApiFromFetch();
		const adapter = simulationAdapter(
			{ storeId: "s-1", kioskId: "k-1" },
			sessionApi,
		);
		expect(adapter).toMatchObject({ mode: "preview", key: "preview:s-1:k-1" });
		expect(await adapter.loadSnapshot()).toEqual({ store: { name: "Loja" } });
		expect(await adapter.record({ id: "j", choice: "registered" })).toEqual({
			journeyId: "j",
		});
		await adapter.reportPrint("j", "unknown");
		expect(mock.requests[0]?.url.searchParams.get("storeId")).toBe("s-1");
		expect(mock.requests[0]?.url.searchParams.get("kioskId")).toBe("k-1");
		expect(mock.requests[1]?.body).toEqual({
			id: "j",
			choice: "registered",
			storeId: "s-1",
			kioskId: "k-1",
		});
		expect(mock.requests[2]?.body).toEqual({
			status: "unknown",
			storeId: "s-1",
			kioskId: "k-1",
		});
		expect(simulationAdapter({ storeId: "s-2" }, sessionApi).key).toBe(
			"preview:s-2:",
		);
	});
});
