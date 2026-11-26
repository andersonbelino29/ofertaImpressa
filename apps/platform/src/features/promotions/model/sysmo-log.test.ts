import type { ErpImportProgress } from "@offer-hub/promotions";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { applySysmoLine, sysmoLogLine, takeSysmoLines } from "./sysmo-log";

const t = (key: string, values?: Record<string, string | number>) =>
	`${key}:${JSON.stringify(values ?? {})}`;

describe("sysmoLogLine", () => {
	it.each<[ErpImportProgress, string]>([
		[{ step: "listing", page: 1 }, 'listing:{"page":1}'],
		[{ step: "listed", page: 2, count: 13 }, 'listed:{"page":2,"count":13}'],
		[
			{ step: "products", total: 4, pending: 3, cached: 1 },
			'products:{"total":4,"cached":1,"pending":3}',
		],
		[
			{
				step: "product",
				index: 2,
				total: 3,
				code: "3908",
				state: "reading",
			},
			'reading:{"code":"3908","index":2,"total":3}',
		],
		[
			{ step: "product", index: 2, total: 3, code: "3908", state: "found" },
			'found:{"code":"3908","index":2,"total":3}',
		],
		[
			{ step: "product", index: 2, total: 3, code: "3908", state: "missing" },
			'missing:{"code":"3908","index":2,"total":3}',
		],
		[{ step: "stopped", message: "demorou" }, 'stopped:{"message":"demorou"}'],
	])("formats %j", (event, expected) => {
		expect(sysmoLogLine(event, t)).toBe(expected);
	});
});

describe("takeSysmoLines", () => {
	it("keeps the unfinished tail", () => {
		expect(takeSysmoLines('{"a":1}\n{"b":2}\n{"c"')).toEqual({
			lines: ['{"a":1}', '{"b":2}'],
			rest: '{"c"',
		});
	});
});

describe("applySysmoLine", () => {
	it("forwards progress and returns the import", () => {
		const seen: ErpImportProgress[] = [];
		expect(
			applySysmoLine(
				JSON.stringify({
					type: "progress",
					progress: { step: "listing", page: 1 },
				}),
				(event) => seen.push(event),
			),
		).toBeNull();
		expect(seen).toEqual([{ step: "listing", page: 1 }]);
		expect(
			applySysmoLine(
				JSON.stringify({
					type: "done",
					data: {
						promotions: [],
						warning: null,
						products: { total: 0, cached: 0, read: 0, missing: 0 },
					},
				}),
				() => {},
			),
		).toEqual({
			promotions: [],
			warning: null,
			products: { total: 0, cached: 0, read: 0, missing: 0 },
		});
	});

	it("throws the ERP failure and a broken line", () => {
		expect(() =>
			applySysmoLine(
				JSON.stringify({
					type: "error",
					status: 409,
					code: "erp_no_stores",
					title: "sem loja",
					fix: "Vincule a loja.",
				}),
				() => {},
			),
		).toThrow(ApiError);
		try {
			applySysmoLine("not-json", () => {});
		} catch (error) {
			expect(error).toBeInstanceOf(ApiError);
			expect((error as ApiError).code).toBe("erp_invalid_response");
		}
		try {
			applySysmoLine(JSON.stringify({ promotions: [] }), () => {});
		} catch (error) {
			expect(error).toBeInstanceOf(ApiError);
			expect((error as ApiError).code).toBe("erp_invalid_response");
			expect((error as ApiError).message).toBe("Resposta inválida do Sysmo.");
		}
	});
});
