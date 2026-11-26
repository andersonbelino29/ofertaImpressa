import { afterAll, describe, expect, it } from "bun:test";
import { createTestAuth } from "@offer-hub/auth/testing";
import { createApi } from "@offer-hub/http";
import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import { createApiDocs } from "@offer-hub/openapi";
import {
	createUnitOfWork,
	createXlsxSheetReader,
} from "@offer-hub/promotions/infra";
import { createPromotionsModule } from "@offer-hub/promotions/module";
import {
	FakeDescriptionNormalizer,
	FakeReportReader,
	FakeStoreLookup,
	FixedClock,
	fakeErpDeps,
	NOW,
} from "@offer-hub/promotions/testing";
import { createAreaFixture } from "../../testing/area-fixture";
import { promotionsModule, promotionsTags } from "./promotions.module";

type Body<T> = { data: T };

const stores = new FakeStoreLookup();
let catalog: ReturnType<typeof createPromotionsModule>["catalog"] | undefined;
const f = await createAreaFixture((t) => {
	const promotions = createPromotionsModule({
		uow: createUnitOfWork(t.db),
		clock: new FixedClock(NOW),
		events: new RecordingEventPublisher(),
		stores,
		sheets: createXlsxSheetReader(),
		reports: new FakeReportReader(),
		normalizer: new FakeDescriptionNormalizer(),
		...fakeErpDeps(),
	});
	catalog = promotions.catalog;
	return promotionsModule({ auth: t.auth, promotions });
}, "flow");
afterAll(() => f.close());

describe("promotionsModule (critical flow)", () => {
	it("imports a spreadsheet, publishes it in two stores and prints the receipt", async () => {
		const org = f.owner.organizationId;
		const centro = stores.add(org, { name: "Centro" });
		const bairro = stores.add(org, { name: "Bairro" });
		const form = new FormData();
		form.set(
			"file",
			new File(
				[
					"CODIGO,DESCRICAO,SETOR,PRECO,UNIDADE\n1001,PIC BOV RESF KG,ACOUGUE,79.90,KG\n",
				],
				"ofertas.csv",
			),
		);
		const imported = await f.call("/v1/promotions/imports/spreadsheet", {
			method: "POST",
			headers: f.owner.bearer,
			body: form,
		});
		const { items } = ((await imported.json()) as Body<{ items: unknown[] }>)
			.data;

		const published = await f.send("POST", "/v1/promotions", f.owner.bearer, {
			storeIds: [centro.id, bairro.id],
			name: "Ofertas da planilha",
			startsOn: "2026-09-16",
			endsOn: "2026-09-16",
			source: "spreadsheet",
			items,
		});
		expect(published.status).toBe(201);
		await published.json();

		const list = await f.call("/v1/promotions?tab=active", {
			headers: f.owner.bearer,
		});
		const active = (
			(await list.json()) as Body<{ name: string; source: string }[]>
		).data;
		expect(active).toHaveLength(2);
		expect(active[0]).toMatchObject({
			name: "Ofertas da planilha",
			source: "spreadsheet",
		});

		const offers = await catalog?.printableOffers(
			org,
			centro.id,
			"2026-09-16",
			58,
		);
		expect(offers?.items).toEqual([
			{
				description: "IA PIC BOV RESF KG",
				category: "Açougue",
				priceCents: 7990,
				unit: "KG",
			},
		]);
		expect(offers?.receiptHtml).toContain("R$ 79,90/kg");
		expect(await catalog?.countByStore(org, bairro.id)).toBe(1);
	});
});

describe("promotionsModule docs", () => {
	it("documents every route, the tags and the multipart uploads", async () => {
		const t = await createTestAuth();
		const app = createApi({
			name: "platform-api",
			version: "0.0.0-test",
			environment: "test",
			cors: { origin: "http://localhost:3001" },
			docs: await createApiDocs({
				title: "Test",
				version: "0.0.0-test",
				environment: "test",
				tags: promotionsTags,
			}),
		}).use(
			promotionsModule({
				auth: t.auth,
				promotions: createPromotionsModule({
					uow: createUnitOfWork(t.db),
					clock: new FixedClock(NOW),
					events: new RecordingEventPublisher(),
					stores: new FakeStoreLookup(),
					sheets: createXlsxSheetReader(),
					reports: new FakeReportReader(),
					normalizer: new FakeDescriptionNormalizer(),
					...fakeErpDeps(),
				}),
			}),
		);
		const res = await app.handle(new Request("http://localhost/docs/json"));
		expect(res.status).toBe(200);
		const spec = (await res.json()) as {
			paths: Record<
				string,
				Record<
					string,
					{
						tags?: string[];
						requestBody?: { content?: Record<string, unknown> };
					}
				>
			>;
			tags: { name: string }[];
		};
		expect(Object.keys(spec.paths)).toEqual(
			expect.arrayContaining([
				"/v1/promotions",
				"/v1/promotions/summary",
				"/v1/promotions/{id}",
				"/v1/promotions/{id}/disable",
				"/v1/promotions/{id}/enable",
				"/v1/promotions/imports/spreadsheet",
				"/v1/promotions/imports/erp-report",
				"/v1/promotions/normalize",
			]),
		);
		expect(spec.tags.map((tag) => tag.name)).toEqual(
			expect.arrayContaining(["Promotions", "Promotion imports"]),
		);
		expect(
			Object.keys(
				spec.paths["/v1/promotions/imports/spreadsheet"]?.post?.requestBody
					?.content ?? {},
			),
		).toContain("multipart/form-data");
		await t.close();
	});
});
