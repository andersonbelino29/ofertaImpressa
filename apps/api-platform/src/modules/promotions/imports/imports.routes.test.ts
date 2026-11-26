import { afterAll, describe, expect, it } from "bun:test";
import { aiError } from "@offer-hub/ai";
import type { Problem } from "@offer-hub/http";
import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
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
import { createAreaFixture } from "../../../testing/area-fixture";
import { promotionsModule } from "../promotions.module";

type Body<T> = { data: T };
type Normalized = {
	items: Record<string, unknown>[];
	provider: string;
	model: string | null;
	warning: string | null;
};

const reports = new FakeReportReader();
const normalizer = new FakeDescriptionNormalizer();
const f = await createAreaFixture((t) =>
	promotionsModule({
		auth: t.auth,
		promotions: createPromotionsModule({
			uow: createUnitOfWork(t.db),
			clock: new FixedClock(NOW),
			events: new RecordingEventPublisher(),
			stores: new FakeStoreLookup(),
			sheets: createXlsxSheetReader(),
			reports,
			normalizer,
			...fakeErpDeps(),
		}),
	}),
);
afterAll(() => f.close());

const owner = f.owner.bearer;

const CSV = [
	"CODIGO;DESCRICAO;SETOR;PRECO;UNIDADE",
	"1001;PIC BOV RESF KG;ACOUGUE;R$ 79,90;KG",
	"1002;CERV HEIN LN 330ML;BEBIDAS;5,99;UN",
	";;;;",
	"1003;SABAO PO OMO 800G;HIGIENE;9,99;",
].join("\n");

function upload(
	path: string,
	file: File | null,
	headers: Record<string, string> = owner,
) {
	const form = new FormData();
	if (file) form.set("file", file);
	return f.call(path, { method: "POST", headers, body: form });
}

describe("POST /v1/promotions/imports/spreadsheet", () => {
	it("reads a CSV, normalizes with the AI and keeps commercial fields", async () => {
		normalizer.configured = true;
		const res = await upload(
			"/v1/promotions/imports/spreadsheet",
			new File([CSV], "ofertas.csv", { type: "text/csv" }),
		);
		expect(res.status).toBe(200);
		const { data } = (await res.json()) as Body<Normalized>;
		expect(data.provider).toBe("fake");
		expect(data.model).toBe("fake-model");
		expect(data.warning).toBeNull();
		expect(data.items).toEqual([
			{
				sku: "1001",
				originalDescription: "PIC BOV RESF KG",
				description: "IA PIC BOV RESF KG",
				category: "acougue",
				priceCents: 7990,
				unit: "KG",
			},
			{
				sku: "1002",
				originalDescription: "CERV HEIN LN 330ML",
				description: "IA CERV HEIN LN 330ML",
				category: "bebidas",
				priceCents: 599,
				unit: "UN",
			},
			{
				sku: "1003",
				originalDescription: "SABAO PO OMO 800G",
				description: "IA SABAO PO OMO 800G",
				category: "limpeza",
				priceCents: 999,
				unit: "UN",
			},
		]);
	});

	it("falls back to the local normalizer without AI", async () => {
		normalizer.configured = false;
		const res = await upload(
			"/v1/promotions/imports/spreadsheet",
			new File([CSV], "ofertas.csv"),
		);
		const { data } = (await res.json()) as Body<Normalized>;
		normalizer.configured = true;
		expect(data).toMatchObject({
			provider: "local",
			model: null,
			warning: "IA não configurada; usado normalizador local.",
		});
		expect(data.items[1]?.description).toBe("Cerveja Heineken Long Neck 330ml");
	});

	it.each<[string, File | null, string]>([
		["no file", null, "Selecione a planilha (.xlsx, .xls ou .csv)."],
		[
			"a PDF",
			new File(["%PDF"], "a.pdf"),
			"Envie uma planilha .xlsx, .xls ou .csv.",
		],
		[
			"an empty sheet",
			new File(["CODIGO;DESCRICAO\n"], "a.csv"),
			"Nenhum item foi encontrado na planilha.",
		],
		[
			"a file over 5 MB",
			new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.xlsx"),
			"A planilha deve ter no máximo 5 MB.",
		],
	])("400 on file for %s", async (_, file, message) => {
		const res = await upload("/v1/promotions/imports/spreadsheet", file);
		expect(res.status).toBe(400);
		const problem = (await res.json()) as Problem;
		expect(problem.errors?.[0]).toMatchObject({ path: "file", message });
	});

	it("401 without credentials", async () => {
		const res = await upload(
			"/v1/promotions/imports/spreadsheet",
			new File([CSV], "a.csv"),
			{},
		);
		expect(res.status).toBe(401);
		await res.json();
	});
});

describe("POST /v1/promotions/imports/erp-report", () => {
	const pdf = () =>
		new File(["%PDF-1.4"], "relatorio.pdf", { type: "application/pdf" });

	it("returns the identified promotions", async () => {
		reports.error = null;
		reports.promotions = [
			{
				name: "1964 - PADARIA 16/09/2026",
				startDate: "2026-09-16",
				endDate: "2026-09-18",
				items: [
					{
						sku: "1",
						originalDescription: "PAO FRANCES KG",
						displayDescription: "Pão Francês",
						category: "Padaria",
						price: 12.99,
						unit: "KG",
					},
					{ sku: "2", originalDescription: "SEM PRECO", price: 0 },
				],
			},
		];
		const res = await upload("/v1/promotions/imports/erp-report", pdf());
		expect(res.status).toBe(200);
		const { data } = (await res.json()) as Body<{ promotions: unknown[] }>;
		expect(data.promotions).toEqual([
			{
				name: "PADARIA 16/09",
				startsOn: "2026-09-16",
				endsOn: "2026-09-18",
				items: [
					{
						sku: "1",
						originalDescription: "PAO FRANCES KG",
						description: "Pão Francês",
						category: "padaria",
						priceCents: 1299,
						unit: "KG",
					},
				],
			},
		]);
		expect(reports.files.at(-1)?.bytes.byteLength).toBe(8);
	});

	it("400 for a spreadsheet and when no file is sent", async () => {
		const wrong = await upload(
			"/v1/promotions/imports/erp-report",
			new File(["x"], "a.csv", { type: "text/csv" }),
		);
		expect(wrong.status).toBe(400);
		expect(((await wrong.json()) as Problem).title).toBe(
			"Envie um relatório em PDF.",
		);
		const missing = await upload("/v1/promotions/imports/erp-report", null);
		expect(missing.status).toBe(400);
		expect(((await missing.json()) as Problem).errors?.[0]?.message).toBe(
			"PDF não recebido.",
		);
	});

	it("422 when no promotion is identified", async () => {
		reports.promotions = [];
		const res = await upload("/v1/promotions/imports/erp-report", pdf());
		expect(res.status).toBe(422);
		expect(((await res.json()) as Problem).title).toBe(
			"Nenhuma promoção foi identificada no relatório.",
		);
	});

	it("shows the AI error", async () => {
		reports.error = aiError("ai_rate_limited");
		const res = await upload("/v1/promotions/imports/erp-report", pdf());
		reports.error = null;
		expect(res.status).toBe(429);
		const problem = (await res.json()) as Problem;
		expect(problem.code).toBe("ai_rate_limited");
		expect(problem.title).toBe(
			"A IA atingiu o limite de uso. Aguarde e tente novamente.",
		);
	});
});

describe("POST /v1/promotions/imports/erp-report without AI", () => {
	it("503 keeps the AI code and Portuguese message", async () => {
		reports.error = aiError("ai_not_configured");
		const res = await upload(
			"/v1/promotions/imports/erp-report",
			new File(["%PDF-1.4"], "relatorio.pdf", { type: "application/pdf" }),
		);
		reports.error = null;
		expect(res.status).toBe(503);
		const problem = (await res.json()) as Problem;
		expect(problem.code).toBe("ai_not_configured");
		expect(problem.title).toStartWith("IA não configurada");
	});
});

describe("POST /v1/promotions/normalize", () => {
	it("normalizes items, keeping sku, original, price and unit", async () => {
		normalizer.answer = (input) => ({
			sku: input.sku,
			description: "Cerveja Heineken Long Neck 330ml",
			category: "Bebidas",
		});
		const res = await f.send("POST", "/v1/promotions/normalize", owner, {
			items: [
				{
					sku: "1002",
					originalDescription: "CERV HEIN LN 330ML",
					category: "mercearia",
					priceCents: 599,
					unit: "un",
				},
			],
		});
		normalizer.answer = null;
		expect(res.status).toBe(200);
		const { data } = (await res.json()) as Body<Normalized>;
		expect(data.items).toEqual([
			{
				sku: "1002",
				originalDescription: "CERV HEIN LN 330ML",
				description: "Cerveja Heineken Long Neck 330ml",
				category: "bebidas",
				priceCents: 599,
				unit: "UN",
			},
		]);
	});

	it("400 for an empty list, 401 without credentials", async () => {
		const empty = await f.send("POST", "/v1/promotions/normalize", owner, {
			items: [],
		});
		expect(empty.status).toBe(400);
		expect(((await empty.json()) as Problem).errors?.[0]?.message).toBe(
			"Inclua pelo menos um item.",
		);
		const anonymous = await f.send(
			"POST",
			"/v1/promotions/normalize",
			{},
			{
				items: [{ description: "X" }],
			},
		);
		expect(anonymous.status).toBe(401);
		await anonymous.json();
	});
});
