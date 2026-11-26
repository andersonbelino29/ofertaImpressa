import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ME, mockFetch, ok } from "@/testing/fetch-mock";
import { Providers } from "@/testing/render";
import { useAccess } from "./use-access";

describe("useAccess", () => {
	it("filters by the permissions of /v1/me", async () => {
		mockFetch({ "GET /v1/me": () => ok(ME.member) });
		const { result } = renderHook(() => useAccess(), { wrapper: Providers });
		await waitFor(() => expect(result.current.can("store:read")).toBe(true));
		expect(result.current.role).toBe("member");
		expect(result.current.can("store:read")).toBe(true);
		expect(result.current.can("store:create")).toBe(false);
	});
});
