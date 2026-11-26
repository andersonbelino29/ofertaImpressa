import type { QueryClient } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { mockFetch, ok } from "@/testing/fetch-mock";
import { createTestQueryClient, Providers } from "@/testing/render";
import { overviewFixture } from "../testing";
import {
	dashboardKeys,
	useDashboard,
	useExportDashboard,
	useSaveStoreFlow,
	useStoreFlow,
} from "./hooks";

const saveFile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/save-file", () => ({ saveFile }));

function setup() {
	const client: QueryClient = createTestQueryClient();
	const invalidate = vi.spyOn(client, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<Providers client={client}>{children}</Providers>
	);
	return { invalidate, wrapper };
}

const query = { from: "2026-11-04", to: "2026-11-10", origin: "all" } as const;

describe("dashboard hooks", () => {
	it("loads the overview with from/to/origin and skips a null query", async () => {
		const api = mockFetch({
			"GET /v1/analytics/dashboard": () => ok(overviewFixture()),
		});
		const { wrapper } = setup();
		const { result } = renderHook(
			() => ({
				overview: useDashboard({ ...query, storeId: "s1" }),
				idle: useDashboard(null),
			}),
			{ wrapper },
		);
		await waitFor(() => expect(result.current.overview.isSuccess).toBe(true));
		expect(result.current.overview.data?.kpis.impressions.value).toBe(120);
		expect(result.current.idle.fetchStatus).toBe("idle");
		const sent = api.last("GET", /dashboard$/);
		expect(Object.fromEntries(sent?.url.searchParams ?? [])).toEqual({
			from: "2026-11-04",
			to: "2026-11-10",
			origin: "all",
			storeId: "s1",
		});
		expect(sent?.headers.get("traceparent")).toBeTruthy();
	});

	it("reads the existing flow of a store/day only with a valid day", async () => {
		const api = mockFetch({
			"GET /v1/analytics/store-flows": () =>
				ok({ storeId: "s1", day: "2026-11-10", coupons: 7, updatedAt: null }),
		});
		const { wrapper } = setup();
		const { result } = renderHook(
			() => ({
				flow: useStoreFlow("s1", "2026-11-10"),
				noDay: useStoreFlow("s1", ""),
			}),
			{ wrapper },
		);
		await waitFor(() => expect(result.current.flow.data?.coupons).toBe(7));
		expect(result.current.noDay.fetchStatus).toBe("idle");
		expect(api.last("GET", /store-flows/)?.url.search).toBe(
			"?storeId=s1&day=2026-11-10",
		);
	});

	it("saves with PUT and invalidates every analytics query", async () => {
		const api = mockFetch({
			"PUT /v1/analytics/store-flows": () =>
				ok({ storeId: "s1", day: "2026-11-10", coupons: 9, updatedAt: "x" }),
		});
		const { wrapper, invalidate } = setup();
		const { result } = renderHook(() => useSaveStoreFlow(), { wrapper });
		await result.current.mutateAsync({
			storeId: "s1",
			day: "2026-11-10",
			coupons: 9,
		});
		expect(api.last("PUT", /store-flows/)?.body).toEqual({
			storeId: "s1",
			day: "2026-11-10",
			coupons: 9,
		});
		expect(invalidate).toHaveBeenCalledWith({ queryKey: dashboardKeys.all });
	});

	it("downloads the CSV as OfertaHub_<from>_<to>.csv", async () => {
		mockFetch({
			"GET /v1/analytics/dashboard/export.csv": () =>
				new Response("﻿Loja;Impressões", {
					headers: { "content-type": "text/csv" },
				}),
		});
		const { wrapper } = setup();
		const { result } = renderHook(() => useExportDashboard(), { wrapper });
		await result.current.mutateAsync(query);
		expect(saveFile).toHaveBeenCalledWith(
			expect.any(Blob),
			"OfertaHub_2026-11-04_2026-11-10.csv",
		);
	});
});
