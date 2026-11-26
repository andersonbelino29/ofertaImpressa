import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import {
	createAesSecretCipher,
	createErpConnectionRepository,
	createErpProductRepository,
	createUnitOfWork,
} from "@offer-hub/promotions/infra";
import { createPromotionsModule } from "@offer-hub/promotions/module";
import {
	FakeDescriptionNormalizer,
	FakeErpClient,
	FakeReportReader,
	FakeSheetReader,
	FakeStoreLookup,
	FixedClock,
	NOW,
} from "@offer-hub/promotions/testing";
import { createAreaFixture } from "../../../testing/area-fixture";
import { promotionsModule } from "../promotions.module";

type Body<T> = { data: T };

const stores = new FakeStoreLookup();
const erpClient = new FakeErpClient();
const f = await createAreaFixture((t) =>
	promotionsModule({
		auth: t.auth,
		promotions: createPromotionsModule({
			uow: createUnitOfWork(t.db),
			clock: new FixedClock(NOW),
			events: new RecordingEventPublisher(),
			stores,
			sheets: new FakeSheetReader(),
			reports: new FakeReportReader(),
			normalizer: new FakeDescriptionNormalizer(),
			erpConnections: createErpConnectionRepository(t.db),
			erpProducts: createErpProductRepository(t.db),
			erpClient,
			cipher: createAesSecretCipher("route-test-secret-0123456789abcdef"),
		}),
	}),
);
afterAll(() => f.close());

const owner = f.owner.bearer;
const member = (await f.joinAs("member@acme.com", "member")).bearer;
const other = await f.signUpWithOrg("owner@other.com", "other");
const storeA = stores.add(f.owner.organizationId, { name: "Loja A" }).id;

const form = (overrides: Record<string, unknown> = {}) => ({
	baseUrl: "https://erp.example.com/api/integradorService",
	username: "user",
	password: "s3nha@",
	storeCodes: [{ storeId: storeA, code: "1" }],
	...overrides,
});

beforeEach(() => {
	erpClient.pingError = null;
	erpClient.listError = null;
	erpClient.productError = null;
	erpClient.promotions = [];
	erpClient.pings.length = 0;
});

describe("ERP routes auth", () => {
	it.each([
		["GET", "/v1/promotions/erp/connection", undefined],
		["PUT", "/v1/promotions/erp/connection", form()],
		["POST", "/v1/promotions/erp/connection/test", form()],
		[
			"POST",
			"/v1/promotions/imports/sysmo",
			{ from: "2026-09-16", to: "2026-09-16" },
		],
		[
			"POST",
			"/v1/promotions/imports/sysmo/progress",
			{ from: "2026-09-16", to: "2026-09-16" },
		],
	])("%s %s answers 401 without credential", async (method, path, body) => {
		const res = await f.send(method, path, {}, body);
		expect(res.status).toBe(401);
		await res.text();
	});

	it.each([
		["GET", "/v1/promotions/erp/connection", undefined],
		["PUT", "/v1/promotions/erp/connection", form()],
		["POST", "/v1/promotions/erp/connection/test", form()],
	])("%s %s answers 403 to a member", async (method, path, body) => {
		const res = await f.send(method, path, member, body);
		expect(res.status).toBe(403);
		await res.text();
	});
});

describe("ERP connection", () => {
	it("answers null, saves, and never returns the password", async () => {
		const empty = await f.send("GET", "/v1/promotions/erp/connection", owner);
		expect(((await empty.json()) as Body<unknown>).data).toBeNull();

		const saved = await f.send(
			"PUT",
			"/v1/promotions/erp/connection",
			owner,
			form(),
		);
		expect(saved.status).toBe(200);
		const text = await saved.text();
		expect(text).not.toContain("s3nha");
		expect((JSON.parse(text) as Body<unknown>).data).toMatchObject({
			provider: "sysmo",
			username: "user",
			partnerKey: "sysmo",
			enabled: true,
			hasPassword: true,
			storeCodes: [{ storeId: storeA, code: "1" }],
		});

		const read = await f.send("GET", "/v1/promotions/erp/connection", owner);
		expect(
			((await read.json()) as Body<{ username: string }>).data.username,
		).toBe("user");

		const foreign = await f.send(
			"GET",
			"/v1/promotions/erp/connection",
			other.bearer,
		);
		expect(((await foreign.json()) as Body<unknown>).data).toBeNull();
	});

	it("answers 400 with errors[]", async () => {
		const res = await f.send(
			"PUT",
			"/v1/promotions/erp/connection",
			owner,
			form({ baseUrl: "erp", storeCodes: [{ storeId: storeA, code: "x" }] }),
		);
		expect(res.status).toBe(400);
		const body = (await res.json()) as { errors: { path: string }[] };
		expect(body.errors.map((e) => e.path)).toEqual(
			expect.arrayContaining(["baseUrl", "storeCodes.0.code"]),
		);
	});

	it("tests the connection, with the saved password when empty", async () => {
		await f
			.send("PUT", "/v1/promotions/erp/connection", owner, form())
			.then((r) => r.text());
		const res = await f.send(
			"POST",
			"/v1/promotions/erp/connection/test",
			owner,
			form({ password: "" }),
		);
		expect(res.status).toBe(200);
		expect(((await res.json()) as Body<{ message: string }>).data.message).toBe(
			"Conexão com o Sysmo funcionando.",
		);
		expect(erpClient.pings[0]?.password).toBe("s3nha@");
	});

	it("keeps the ERP failure status and code", async () => {
		erpClient.pingError = new DomainError(
			"erp_unauthorized",
			"Usuário ou senha da API do Sysmo inválidos.",
			{
				status: 422,
			},
		);
		const res = await f.send(
			"POST",
			"/v1/promotions/erp/connection/test",
			owner,
			form(),
		);
		expect(res.status).toBe(422);
		expect(await res.json()).toMatchObject({ code: "erp_unauthorized" });
	});
});

describe("POST /v1/promotions/imports/sysmo", () => {
	const period = { from: "2026-09-16", to: "2026-09-22" };

	it("answers 409 while another organization has no connection", async () => {
		const res = await f.send(
			"POST",
			"/v1/promotions/imports/sysmo",
			other.bearer,
			period,
		);
		expect(res.status).toBe(409);
		expect(await res.json()).toMatchObject({ code: "erp_not_configured" });
	});

	it("answers 400 for an invalid period", async () => {
		const res = await f.send("POST", "/v1/promotions/imports/sysmo", owner, {
			from: "2026-09-22",
			to: "2026-09-16",
		});
		expect(res.status).toBe(400);
		await res.text();
	});

	it("brings the promotions of the linked stores to a member", async () => {
		await f
			.send("PUT", "/v1/promotions/erp/connection", owner, form())
			.then((r) => r.text());
		erpClient.promotions = [
			{
				code: "1279",
				name: "FEIRINHA",
				startsOn: "2026-09-16",
				endsOn: "2026-09-16",
				storeCodes: ["1", "9"],
				items: [
					{
						productCode: "4712",
						prices: [
							{
								storeCode: "1",
								basePrice: 7.99,
								promoPrice: 5.99,
								discountPercent: 0,
								packPrice: null,
							},
						],
					},
				],
			},
		];
		erpClient.products = new Map([
			[
				"4712",
				{
					code: "4712",
					description: "TOMATE KG",
					unit: "KG",
					department: "FLV",
					gtin: null,
				},
			],
		]);
		const res = await f.send(
			"POST",
			"/v1/promotions/imports/sysmo",
			member,
			period,
		);
		expect(res.status).toBe(200);
		expect(((await res.json()) as Body<unknown>).data).toEqual({
			promotions: [
				{
					externalCode: "1279",
					name: "FEIRINHA",
					startsOn: "2026-09-16",
					endsOn: "2026-09-16",
					storeIds: [storeA],
					items: [
						{
							sku: "4712",
							originalDescription: "TOMATE KG",
							description: expect.any(String),
							category: "hortifruti",
							priceCents: 599,
							unit: "KG",
						},
					],
				},
			],
			warning: null,
			products: { total: 1, cached: 0, read: 1, missing: 0 },
		});
	});

	it("keeps the ERP failure status", async () => {
		await f
			.send("PUT", "/v1/promotions/erp/connection", owner, form())
			.then((r) => r.text());
		erpClient.listError = new DomainError("erp_unavailable", "fora do ar", {
			status: 502,
		});
		const res = await f.send(
			"POST",
			"/v1/promotions/imports/sysmo",
			owner,
			period,
		);
		expect(res.status).toBe(502);
		const problem = (await res.json()) as Record<string, unknown>;
		expect(problem).toMatchObject({ code: "erp_unavailable" });
		expect(JSON.stringify(problem)).toContain("fora do ar");
	});
});

describe("POST /v1/promotions/imports/sysmo/progress", () => {
	const period = { from: "2026-09-16", to: "2026-09-22" };

	const linesOf = async (res: Response) =>
		(await res.text())
			.trim()
			.split("\n")
			.filter(Boolean)
			.map(
				(line) =>
					JSON.parse(line) as { type: string; progress?: { step: string } },
			);

	it("streams each step and then the same import body", async () => {
		await f
			.send("PUT", "/v1/promotions/erp/connection", owner, form())
			.then((r) => r.text());
		erpClient.promotions = [
			{
				code: "1279",
				name: "FEIRINHA",
				startsOn: "2026-09-16",
				endsOn: "2026-09-16",
				storeCodes: ["1"],
				items: [
					{
						productCode: "9991",
						prices: [
							{
								storeCode: "1",
								basePrice: 7.99,
								promoPrice: 5.99,
								discountPercent: 0,
								packPrice: null,
							},
						],
					},
				],
			},
		];
		erpClient.products = new Map([
			[
				"9991",
				{
					code: "9991",
					description: "TOMATE KG",
					unit: "KG",
					department: "FLV",
					gtin: null,
				},
			],
		]);
		const res = await f.send(
			"POST",
			"/v1/promotions/imports/sysmo/progress",
			member,
			period,
		);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("application/x-ndjson");
		const lines = await linesOf(res);
		expect(lines.map((line) => line.type)).toContain("progress");
		expect(lines.some((line) => line.progress?.step === "listing")).toBe(true);
		expect(lines.some((line) => line.progress?.step === "product")).toBe(true);
		expect(lines.at(-1)).toMatchObject({
			type: "done",
			data: {
				promotions: [{ externalCode: "1279", name: "FEIRINHA" }],
				warning: null,
			},
		});
	});

	it("writes the ERP failure as the last line", async () => {
		await f
			.send("PUT", "/v1/promotions/erp/connection", owner, form())
			.then((r) => r.text());
		erpClient.listError = new DomainError("erp_unavailable", "fora do ar", {
			status: 502,
			fix: "Sysmo fora do ar.",
		});
		const res = await f.send(
			"POST",
			"/v1/promotions/imports/sysmo/progress",
			owner,
			period,
		);
		expect(res.status).toBe(200);
		const lines = await linesOf(res);
		expect(lines.at(-1)).toMatchObject({
			type: "error",
			status: 502,
			code: "erp_unavailable",
			fix: "Sysmo fora do ar.",
		});
	});
});
