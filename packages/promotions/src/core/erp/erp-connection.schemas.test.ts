import { describe, expect, it } from "bun:test";
import {
	ERP_MESSAGES,
	erpConnectionSaveSchema,
	erpImportSchema,
} from "./erp-connection.schemas";

const STORE_A = "0190a000-0000-7000-8000-0000000000a1";
const STORE_B = "0190a000-0000-7000-8000-0000000000b1";

const valid = {
	baseUrl: " https://erp.example.com/api/integradorService/ ",
	username: " user ",
	password: "secret",
	storeCodes: [{ storeId: STORE_A, code: " 1 " }],
};

const messages = (raw: unknown) => {
	const result = erpConnectionSaveSchema.safeParse(raw);
	return result.success
		? []
		: result.error.issues.map((i) => [i.path.join("."), i.message]);
};

describe("erpConnectionSaveSchema", () => {
	it("trims, drops the trailing slash and fills the defaults", () => {
		expect(erpConnectionSaveSchema.parse(valid)).toEqual({
			baseUrl: "https://erp.example.com/api/integradorService",
			username: "user",
			password: "secret",
			partnerKey: "sysmo",
			enabled: true,
			storeCodes: [{ storeId: STORE_A, code: "1" }],
		});
	});

	it("keeps an empty password (the saved one is used)", () => {
		const { password: _, ...rest } = valid;
		expect(erpConnectionSaveSchema.parse(rest).password).toBe("");
	});

	it.each([
		[
			"baseUrl without http",
			{ baseUrl: "erp.example.com" },
			"baseUrl",
			ERP_MESSAGES.baseUrl,
		],
		["empty user", { username: " " }, "username", ERP_MESSAGES.username],
		[
			"long partner key",
			{ partnerKey: "x".repeat(61) },
			"partnerKey",
			ERP_MESSAGES.partnerKey,
		],
		[
			"store code with letters",
			{ storeCodes: [{ storeId: STORE_A, code: "A1" }] },
			"storeCodes.0.code",
			ERP_MESSAGES.storeCode,
		],
		[
			"store repeated",
			{
				storeCodes: [
					{ storeId: STORE_A, code: "1" },
					{ storeId: STORE_A, code: "2" },
				],
			},
			"storeCodes.1.storeId",
			ERP_MESSAGES.storeRepeated,
		],
		[
			"code repeated",
			{
				storeCodes: [
					{ storeId: STORE_A, code: "1" },
					{ storeId: STORE_B, code: "1" },
				],
			},
			"storeCodes.1.code",
			ERP_MESSAGES.codeRepeated,
		],
	])("rejects %s", (_, patch, path, message) => {
		expect(messages({ ...valid, ...patch })).toContainEqual([path, message]);
	});
});

describe("erpImportSchema", () => {
	it("accepts a period", () => {
		expect(
			erpImportSchema.parse({ from: "2026-11-17", to: "2026-11-24" }),
		).toEqual({
			from: "2026-11-17",
			to: "2026-11-24",
		});
	});

	it("rejects an invalid date", () => {
		expect(
			erpImportSchema.safeParse({ from: "17/11", to: "2026-11-24" }).success,
		).toBe(false);
	});

	it("rejects the end before the start", () => {
		const result = erpImportSchema.safeParse({
			from: "2026-11-24",
			to: "2026-11-17",
		});
		expect(result.error?.issues[0]).toMatchObject({
			path: ["to"],
			message: ERP_MESSAGES.periodOrder,
		});
	});
});
