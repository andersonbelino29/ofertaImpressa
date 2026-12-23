import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { mockFetch, ok, problem } from "@/testing/fetch-mock";
import { createTestQueryClient, Providers } from "@/testing/render";
import { CONNECTED, whatsappTemplate } from "../testing";
import {
	useCreateWhatsappTemplate,
	useDeleteWhatsappTemplate,
	useDisconnectWhatsapp,
	useRefreshWhatsapp,
	useStartWhatsappConnect,
	useSyncWhatsappTemplates,
	useWhatsappStatus,
	useWhatsappTemplates,
} from "./hooks";
import { whatsappKeys } from "./whatsapp-api";

const T = whatsappTemplate();

function setup() {
	const client = createTestQueryClient();
	const wrapper = ({ children }: { children: ReactNode }) => (
		<Providers client={client}>{children}</Providers>
	);
	return { client, wrapper };
}

describe("whatsapp hooks", () => {
	it("reads the status and the templates", async () => {
		mockFetch({
			"GET /v1/whatsapp": () => ok(CONNECTED),
			"GET /v1/whatsapp/templates": () => ok([T]),
		});
		const { wrapper } = setup();
		const { result } = renderHook(
			() => ({
				status: useWhatsappStatus(),
				templates: useWhatsappTemplates(),
			}),
			{ wrapper },
		);
		await waitFor(() => {
			expect(result.current.status.data?.status).toBe("connected");
			expect(result.current.templates.data).toEqual([T]);
		});
	});

	it("does not ask while disabled, nor retry a failure", async () => {
		const fetch = mockFetch({
			"GET /v1/whatsapp": () => problem(403, "forbidden"),
		});
		const { wrapper } = setup();
		const off = renderHook(() => useWhatsappStatus(false), { wrapper });
		expect(off.result.current.fetchStatus).toBe("idle");
		expect(fetch.requests).toHaveLength(0);
		const on = renderHook(() => useWhatsappStatus(), { wrapper });
		await waitFor(() => expect(on.result.current.isError).toBe(true));
		expect(fetch.requests).toHaveLength(1);
	});

	it("starts the connection, disconnects and refreshes what depends on it", async () => {
		mockFetch({
			"POST /v1/whatsapp/connect-session": () =>
				ok({
					publishableKey: "pk",
					mode: "normal",
					webhookUrl: "https://x/abc",
					metadata: { organizationId: "o" },
				}),
			"DELETE /v1/whatsapp": () => ok(CONNECTED),
		});
		const { wrapper, client } = setup();
		client.setQueryData(whatsappKeys.status, CONNECTED);
		client.setQueryData(["settings", "integrations"], {});
		const { result } = renderHook(
			() => ({
				start: useStartWhatsappConnect(),
				disconnect: useDisconnectWhatsapp(),
				refresh: useRefreshWhatsapp(),
			}),
			{ wrapper },
		);
		await act(async () => {
			expect(
				(await result.current.start.mutateAsync("normal")).publishableKey,
			).toBe("pk");
			await result.current.disconnect.mutateAsync();
		});
		expect(client.getQueryState(whatsappKeys.status)?.isInvalidated).toBe(true);
		expect(
			client.getQueryState(["settings", "integrations"])?.isInvalidated,
		).toBe(true);
	});

	it("creates, syncs and deletes templates", async () => {
		mockFetch({
			"POST /v1/whatsapp/templates": () => ok(T),
			"POST /v1/whatsapp/templates/sync": () => ok([T]),
			"DELETE /v1/whatsapp/templates/t1": () =>
				new Response(null, { status: 204 }),
		});
		const { wrapper, client } = setup();
		const { result } = renderHook(
			() => ({
				create: useCreateWhatsappTemplate(),
				sync: useSyncWhatsappTemplates(),
				remove: useDeleteWhatsappTemplate(),
			}),
			{ wrapper },
		);
		await act(async () => {
			await result.current.create.mutateAsync({
				name: "quinta",
				category: "marketing",
				body: "Oi",
			});
			await result.current.sync.mutateAsync();
			await result.current.remove.mutateAsync("t1");
		});
		expect(client.getQueryData(whatsappKeys.templates)).toEqual([T]);
	});
});
