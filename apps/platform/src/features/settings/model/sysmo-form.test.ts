import { ERP_MESSAGES } from "@offer-hub/promotions";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import {
	type ErpConnection,
	sysmoFormFrom,
	sysmoFormToBody,
	sysmoPill,
	sysmoServerErrors,
	validateSysmoForm,
} from "./sysmo-form";

const STORE_A = "0190a000-0000-7000-8000-0000000000a1";
const STORE_B = "0190a000-0000-7000-8000-0000000000b2";

const CONNECTION: ErpConnection = {
	provider: "sysmo",
	baseUrl: "https://erp.example.com/api",
	username: "user",
	partnerKey: "abc",
	enabled: false,
	hasPassword: true,
	storeCodes: [{ storeId: STORE_A, code: "1" }],
	updatedAt: "2026-11-17T12:00:00.000Z",
};

describe("sysmoFormFrom / sysmoFormToBody", () => {
	it("starts empty with partner key sysmo and active", () => {
		expect(sysmoFormFrom(null)).toEqual({
			baseUrl: "",
			username: "",
			password: "",
			partnerKey: "sysmo",
			enabled: true,
			codes: {},
		});
	});

	it("loads a connection without the password and sends only stores with code", () => {
		const values = sysmoFormFrom(CONNECTION);
		expect(values).toMatchObject({
			partnerKey: "abc",
			enabled: false,
			password: "",
		});
		expect(
			sysmoFormToBody({
				...values,
				baseUrl: " https://x.com ",
				codes: { [STORE_A]: " 1 ", [STORE_B]: " " },
			}),
		).toEqual({
			baseUrl: "https://x.com",
			username: "user",
			password: "",
			partnerKey: "abc",
			enabled: false,
			storeCodes: [{ storeId: STORE_A, code: "1" }],
		});
	});
});

describe("validateSysmoForm", () => {
	const valid = { ...sysmoFormFrom(CONNECTION), codes: { [STORE_A]: "1" } };

	it("accepts a valid form with the password saved", () => {
		expect(validateSysmoForm(valid, true)).toEqual({});
	});

	it("requires the password the first time", () => {
		expect(validateSysmoForm(valid, false)).toEqual({
			password: ERP_MESSAGES.passwordRequired,
		});
	});

	it("puts store code errors on the store", () => {
		const errors = validateSysmoForm(
			{ ...valid, baseUrl: "x", codes: { [STORE_A]: "1", [STORE_B]: "1" } },
			true,
		);
		expect(errors).toEqual({
			baseUrl: ERP_MESSAGES.baseUrl,
			[`codes.${STORE_B}`]: ERP_MESSAGES.codeRepeated,
		});
	});
});

describe("sysmoServerErrors", () => {
	const values = { ...sysmoFormFrom(null), codes: { [STORE_A]: "1" } };
	const apiError = (errors: { path: string; message: string }[]) =>
		new ApiError({
			type: "x",
			code: "invalid_input",
			title: "Invalid input",
			status: 400,
			requestId: "r",
			traceId: "t",
			errors,
		});

	it("maps the server paths to the form fields", () => {
		expect(
			sysmoServerErrors(
				apiError([
					{ path: "password", message: "Informe a senha." },
					{ path: "storeCodes.0.storeId", message: "Loja indisponível." },
					{ path: "storeCodes.5.code", message: "Outro." },
				]),
				values,
			),
		).toEqual({
			password: "Informe a senha.",
			[`codes.${STORE_A}`]: "Loja indisponível.",
			codes: "Outro.",
		});
	});

	it("ignores other errors", () => {
		expect(sysmoServerErrors(new Error("x"), values)).toEqual({});
	});
});

describe("sysmoPill", () => {
	it.each([
		[undefined, true, "loading"],
		[null, false, "pending"],
		[CONNECTION, false, "disabled"],
		[{ ...CONNECTION, enabled: true }, false, "connected"],
	] as const)("%#", (connection, loading, expected) => {
		expect(sysmoPill(connection, loading)).toBe(expected);
	});
});
