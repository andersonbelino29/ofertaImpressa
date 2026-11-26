import { describe, expect, it } from "vitest";
import { list, mockFetch, ok } from "@/testing/fetch-mock";
import { listItem, PROMO_ID, promotion, STORE_A } from "../testing";
import { createPromotionsApi } from "./promotions-api";
import { promotionKeys } from "./query-keys";

const noContent = () => new Response(null, { status: 204 });

describe("promotionsApi", () => {
	it("lists with the query and returns the page", async () => {
		const api = mockFetch({
			"GET /v1/promotions": () => list([listItem()], "next"),
		});
		const page = await createPromotionsApi().list({
			tab: "active",
			storeId: STORE_A,
		});
		expect(page.nextCursor).toBe("next");
		expect(page.items[0]?.name).toBe("Fim de semana");
		expect(api.requests[0]?.url.searchParams.get("tab")).toBe("active");
		expect(api.requests[0]?.headers.get("traceparent")).toBeTruthy();
	});

	it("reads the summary and one promotion", async () => {
		mockFetch({
			"GET /v1/promotions/summary": () =>
				ok({
					pending: 0,
					active: 1,
					scheduled: 2,
					inactive: 3,
					activeItems: 4,
				}),
			[`GET /v1/promotions/${PROMO_ID}`]: () => ok(promotion()),
		});
		const api = createPromotionsApi();
		expect((await api.summary()).scheduled).toBe(2);
		expect((await api.get(PROMO_ID)).items).toHaveLength(2);
	});

	it("sends the writes", async () => {
		const mock = mockFetch({
			"POST /v1/promotions": () =>
				ok({ promotions: [promotion()], message: "ok" }),
			[`PATCH /v1/promotions/${PROMO_ID}`]: () =>
				ok({ promotion: promotion(), stores: 2, message: "salvo" }),
			[`POST /v1/promotions/${PROMO_ID}/disable`]: () =>
				ok(promotion({ enabled: false })),
			[`POST /v1/promotions/${PROMO_ID}/enable`]: () => ok(promotion()),
			[`POST /v1/promotions/${PROMO_ID}/approve`]: () =>
				ok({ promotions: [promotion()], message: "aprovada" }),
			[`DELETE /v1/promotions/${PROMO_ID}`]: noContent,
			"POST /v1/promotions/normalize": () =>
				ok({ items: [], provider: "local", model: null, warning: "w" }),
		});
		const api = createPromotionsApi();
		const input = {
			storeIds: [STORE_A],
			name: "Ofertas",
			startsOn: "2026-09-16",
			endsOn: "2026-09-16",
			source: "manual" as const,
			items: [],
		};
		expect((await api.publish(input)).message).toBe("ok");
		expect(mock.last("POST", /\/v1\/promotions$/)?.body).toEqual(input);
		expect(
			(await api.update(PROMO_ID, { ...input, replicateToStoreIds: [] }))
				.stores,
		).toBe(2);
		expect((await api.disable(PROMO_ID)).enabled).toBe(false);
		await api.enable(PROMO_ID, {
			startsOn: "2026-09-16",
			endsOn: "2026-09-17",
		});
		expect(mock.last("POST", /enable$/)?.body).toEqual({
			startsOn: "2026-09-16",
			endsOn: "2026-09-17",
		});
		expect((await api.approve(PROMO_ID)).message).toBe("aprovada");
		await api.delete(PROMO_ID);
		expect((await api.normalize([])).warning).toBe("w");
		expect(mock.last("POST", /normalize$/)?.body).toEqual({ items: [] });
	});

	it("fetches the Sysmo promotions of a period and reports each step", async () => {
		const steps: string[] = [];
		const mock = mockFetch({
			"POST /v1/promotions/imports/sysmo/progress": () =>
				new Response(
					[
						JSON.stringify({
							type: "progress",
							progress: { step: "listing", page: 1 },
						}),
						JSON.stringify({
							type: "done",
							data: {
								promotions: [],
								warning: null,
								products: { total: 0, cached: 0, read: 0, missing: 0 },
							},
						}),
					].join("\n"),
					{ headers: { "content-type": "application/x-ndjson" } },
				),
		});
		const api = createPromotionsApi();
		const result = await api.importSysmo(
			{ from: "2026-11-17", to: "2026-11-24" },
			(event) => steps.push(event.step),
		);
		expect(result.promotions).toEqual([]);
		expect(steps).toEqual(["listing"]);
		expect(mock.last("POST", /progress$/)?.body).toEqual({
			from: "2026-11-17",
			to: "2026-11-24",
		});
	});

	it("turns a Sysmo progress error line into an ApiError", async () => {
		mockFetch({
			"POST /v1/promotions/imports/sysmo/progress": () =>
				new Response(
					JSON.stringify({
						type: "error",
						status: 409,
						code: "erp_no_stores",
						title: "sem loja",
						fix: "Vincule a loja.",
					}),
					{ headers: { "content-type": "application/x-ndjson" } },
				),
		});
		await expect(
			createPromotionsApi().importSysmo({
				from: "2026-11-17",
				to: "2026-11-24",
			}),
		).rejects.toMatchObject({ code: "erp_no_stores", fix: "Vincule a loja." });
	});

	it("uploads files as multipart", async () => {
		const mock = mockFetch({
			"POST /v1/promotions/imports/spreadsheet": () =>
				ok({ items: [], provider: "fake", model: "m", warning: null }),
			"POST /v1/promotions/imports/erp-report": () => ok({ promotions: [] }),
		});
		const api = createPromotionsApi();
		const file = new File(["a;b"], "ofertas.csv", { type: "text/csv" });
		expect((await api.importSpreadsheet(file)).model).toBe("m");
		expect((await api.importReport(file)).promotions).toEqual([]);
		expect(mock.requests).toHaveLength(2);
		expect(mock.requests[0]?.headers.get("content-type")).toBeNull();
	});

	it("builds query keys under one root", () => {
		expect(promotionKeys.list({ tab: "active" })[0]).toBe("promotions");
		expect(promotionKeys.summary({})).toEqual(["promotions", "summary", {}]);
		expect(promotionKeys.detail("x")).toEqual(["promotions", "detail", "x"]);
	});
});
