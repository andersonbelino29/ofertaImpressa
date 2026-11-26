import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ME, mockFetch, ok } from "@/testing/fetch-mock";
import { Providers } from "@/testing/render";
import { hasPermission, usePermissions } from "./use-permissions";

describe("hasPermission", () => {
	it("checks resource:action against /v1/me", () => {
		expect(hasPermission(ME.member, "store:read")).toBe(true);
		expect(hasPermission(ME.member, "store:delete")).toBe(false);
		expect(hasPermission(undefined, "store:read")).toBe(false);
		expect(hasPermission(ME.member, "nothing")).toBe(false);
	});
});

describe("usePermissions", () => {
	it("loads /v1/me from api-auth and answers can()", async () => {
		const api = mockFetch({ "GET /v1/me": () => ok(ME.owner) });
		const { result } = renderHook(() => usePermissions(), {
			wrapper: Providers,
		});
		expect(result.current.isLoading).toBe(true);
		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.can("network:delete")).toBe(true);
		expect(result.current.me?.role).toBe("owner");
		expect(api.requests[0]?.url.origin).toBe("http://localhost:3002");
	});
});
