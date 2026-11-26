import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { list, mockFetch, ok } from "@/testing/fetch-mock";
import { Providers } from "@/testing/render";
import { kiosk, layoutView } from "../testing";
import {
	useActivateKiosk,
	useChangeKioskStatus,
	useCreateKiosk,
	useDeleteKiosk,
	useGeneratePairingCode,
	useInstallation,
	useKiosk,
	useKioskLayout,
	useKioskPages,
	useKiosksSummary,
	useReleaseInstallation,
	useSaveLayout,
	useStoreKiosks,
	useUpdateKiosk,
	useUploadLogo,
} from "./hooks";

const wrapper = ({ children }: { children: ReactNode }) => (
	<Providers>{children}</Providers>
);

describe("kiosk hooks", () => {
	it("pages through the devices", async () => {
		mockFetch({
			"GET /v1/kiosks": (request) =>
				request.url.searchParams.get("cursor")
					? list([kiosk({ id: "k-2" })])
					: list([kiosk()], "c-1"),
		});
		const { result } = renderHook(() => useKioskPages({ sort: "name:asc" }), {
			wrapper,
		});
		await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
		expect(result.current.hasNextPage).toBe(true);
		await act(() => result.current.fetchNextPage());
		await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
	});

	it("reads summary, kiosk, store kiosks, installation and layout", async () => {
		mockFetch({
			"GET /v1/kiosks/summary": () =>
				ok({ total: 2, active: 1, pendingActivation: 1, inactive: 0 }),
			"GET /v1/kiosks/k-1": () => ok(kiosk()),
			"GET /v1/kiosks": () => list([kiosk()]),
			"GET /v1/kiosks/k-1/installation": () => ok(null),
			"GET /v1/kiosk-layouts": () => ok(layoutView()),
		});
		const { result } = renderHook(
			() => ({
				summary: useKiosksSummary(),
				kiosk: useKiosk("k-1"),
				none: useKiosk(undefined),
				store: useStoreKiosks("s-1"),
				installation: useInstallation("k-1"),
				layout: useKioskLayout("s-1"),
			}),
			{ wrapper },
		);
		await waitFor(() => expect(result.current.layout.data).toBeDefined());
		await waitFor(() =>
			expect(result.current.installation.isSuccess).toBe(true),
		);
		expect(result.current.summary.data?.total).toBe(2);
		expect(result.current.kiosk.data?.id).toBe("k-1");
		expect(result.current.none.fetchStatus).toBe("idle");
		expect(result.current.store.data?.items).toHaveLength(1);
	});

	it("runs every write", async () => {
		const noContent = () => new Response(null, { status: 204 });
		const api = mockFetch({
			"POST /v1/kiosks": () => ok(kiosk()),
			"PATCH /v1/kiosks/k-1": () => ok(kiosk()),
			"POST /v1/kiosks/k-1/activate": () => ok(kiosk({ status: "active" })),
			"POST /v1/kiosks/k-1/status": () => ok(kiosk({ status: "inactive" })),
			"DELETE /v1/kiosks/k-1": noContent,
			"POST /v1/kiosks/k-1/pairing-code": () =>
				ok({ code: "C", expiresAt: "2026-01-01T00:00:00Z" }),
			"DELETE /v1/kiosks/k-1/installation": noContent,
			"PUT /v1/kiosk-layouts": () => ok({}),
			"POST /v1/uploads/logos": () => ok({ url: "u" }),
		});
		const { result } = renderHook(
			() => ({
				create: useCreateKiosk(),
				update: useUpdateKiosk("k-1"),
				activate: useActivateKiosk(),
				status: useChangeKioskStatus(),
				remove: useDeleteKiosk(),
				pairing: useGeneratePairingCode(),
				release: useReleaseInstallation(),
				save: useSaveLayout(),
				upload: useUploadLogo(),
			}),
			{ wrapper },
		);
		await act(async () => {
			await result.current.create.mutateAsync({ storeId: "s-1", name: "T" });
			await result.current.update.mutateAsync({ name: "U" });
			await result.current.activate.mutateAsync({
				id: "k-1",
				plan: "monthly",
				paymentMethod: "pix",
			});
			await result.current.status.mutateAsync({
				id: "k-1",
				status: "inactive",
			});
			await result.current.remove.mutateAsync("k-1");
			await result.current.pairing.mutateAsync("k-1");
			await result.current.release.mutateAsync("k-1");
			await result.current.save.mutateAsync({
				...layoutView().layout,
				storeId: "s-1",
			});
			await result.current.upload.mutateAsync(new File(["x"], "l.png"));
		});
		expect(api.requests.map((r) => `${r.method} ${r.url.pathname}`)).toEqual(
			expect.arrayContaining([
				"POST /v1/kiosks",
				"PATCH /v1/kiosks/k-1",
				"POST /v1/kiosks/k-1/activate",
				"POST /v1/kiosks/k-1/status",
				"DELETE /v1/kiosks/k-1",
				"POST /v1/kiosks/k-1/pairing-code",
				"DELETE /v1/kiosks/k-1/installation",
				"PUT /v1/kiosk-layouts",
				"POST /v1/uploads/logos",
			]),
		);
	});
});
