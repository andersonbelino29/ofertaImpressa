import { describe, expect, it } from "vitest";
import { json, list, mockFetch, ok } from "@/testing/fetch-mock";
import { kiosk, layoutView } from "../testing";
import { kiosksApi } from "./kiosks-api";

const noContent = () => new Response(null, { status: 204 });

describe("kiosksApi", () => {
	it("lists with CSV filters and maps the page", async () => {
		const api = mockFetch({ "GET /v1/kiosks": () => list([kiosk()], "next") });
		const page = await kiosksApi.kiosks.list({
			status: ["active", "inactive"],
			limit: 24,
		});
		expect(page).toEqual({ items: [kiosk()], nextCursor: "next" });
		const url = api.requests[0]?.url;
		expect(url?.searchParams.get("status")).toBe("active,inactive");
		expect(api.requests[0]?.headers.get("traceparent")).toBeTruthy();
	});

	it("reads, creates, updates, activates, changes status and deletes", async () => {
		const api = mockFetch({
			"GET /v1/kiosks/summary": () =>
				ok({ total: 1, active: 0, pendingActivation: 1, inactive: 0 }),
			"GET /v1/kiosks/k-1": () => ok(kiosk()),
			"POST /v1/kiosks": () => ok(kiosk()),
			"PATCH /v1/kiosks/k-1": () => ok(kiosk({ name: "X" })),
			"POST /v1/kiosks/k-1/activate": () =>
				ok(kiosk({ status: "active", code: "ABCDEF0123" })),
			"POST /v1/kiosks/k-1/status": () => ok(kiosk({ status: "inactive" })),
			"DELETE /v1/kiosks/k-1": noContent,
		});
		expect((await kiosksApi.kiosks.summary()).total).toBe(1);
		expect((await kiosksApi.kiosks.get("k-1")).id).toBe("k-1");
		await kiosksApi.kiosks.create({ storeId: "s-1", name: "T" });
		expect(api.last("POST", /\/v1\/kiosks$/)?.body).toEqual({
			storeId: "s-1",
			name: "T",
		});
		expect((await kiosksApi.kiosks.update("k-1", { name: "X" })).name).toBe(
			"X",
		);
		expect(
			(
				await kiosksApi.kiosks.activate("k-1", {
					plan: "annual",
					paymentMethod: "pix",
				})
			).code,
		).toBe("ABCDEF0123");
		expect(api.last("POST", /activate$/)?.body).toEqual({
			plan: "annual",
			paymentMethod: "pix",
		});
		await kiosksApi.kiosks.changeStatus("k-1", "inactive");
		expect(api.last("POST", /status$/)?.body).toEqual({ status: "inactive" });
		await kiosksApi.kiosks.delete("k-1");
		expect(api.last("DELETE", /k-1$/)).toBeDefined();
	});

	it("pairing code, installation and release", async () => {
		mockFetch({
			"POST /v1/kiosks/k-1/pairing-code": () =>
				ok({ code: "AB".repeat(16), expiresAt: "2026-11-10T15:00:00.000Z" }),
			"GET /v1/kiosks/k-1/installation": () => ok(null),
			"DELETE /v1/kiosks/k-1/installation": noContent,
		});
		expect((await kiosksApi.stations.pairingCode("k-1")).code).toHaveLength(32);
		expect(await kiosksApi.stations.installation("k-1")).toBeNull();
		await expect(kiosksApi.stations.release("k-1")).resolves.toBeUndefined();
	});

	it("layouts, simulation snapshot and logo upload", async () => {
		const api = mockFetch({
			"GET /v1/kiosk-layouts": () => ok(layoutView()),
			"PUT /v1/kiosk-layouts": () => ok({ id: "l-1" }),
			"GET /v1/kiosks/simulation/snapshot": () => ok({ kiosk: null }),
			"POST /v1/uploads/logos": () =>
				ok({ url: "https://cdn/l.png", key: "l.png" }),
		});
		await kiosksApi.layouts.get("s-1", "k-1");
		expect(
			api.last("GET", /kiosk-layouts/)?.url.searchParams.get("kioskId"),
		).toBe("k-1");
		await kiosksApi.layouts.get("s-1");
		expect(
			api.last("GET", /kiosk-layouts/)?.url.searchParams.has("kioskId"),
		).toBe(false);
		await kiosksApi.layouts.save({ ...layoutView().layout, storeId: "s-1" });
		expect(api.last("PUT", /kiosk-layouts/)?.body).toMatchObject({
			storeId: "s-1",
		});
		await kiosksApi.simulation.snapshot("s-1");
		expect(api.last("GET", /snapshot/)?.url.searchParams.get("storeId")).toBe(
			"s-1",
		);
		const file = new File(["x"], "logo.png", { type: "image/png" });
		expect(await kiosksApi.uploadLogo(file)).toBe("https://cdn/l.png");
		api.on("POST /v1/uploads/logos", () =>
			json({ url: "https://cdn/raw.png" }),
		);
		expect(await kiosksApi.uploadLogo(file)).toBe("https://cdn/raw.png");
	});
});
