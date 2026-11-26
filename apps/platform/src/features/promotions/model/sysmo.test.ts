import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { defaultSysmoPeriod, needsSysmoSetup, sysmoEntries } from "./sysmo";

const problem = (code: string) =>
	new ApiError({
		type: "x",
		code,
		title: code,
		status: 409,
		requestId: "r",
		traceId: "t",
	});

describe("sysmo model", () => {
	it("selects every promotion with a unique key", () => {
		const base = {
			name: "A",
			startsOn: "",
			endsOn: "",
			items: [],
			storeIds: [],
		};
		expect(
			sysmoEntries([
				{ ...base, externalCode: "1" },
				{ ...base, externalCode: "1" },
			]).map((e) => [e.key, e.selected]),
		).toEqual([
			["sysmo-1-0", true],
			["sysmo-1-1", true],
		]);
	});

	it("starts with today and the next 7 days", () => {
		expect(defaultSysmoPeriod("2026-11-28")).toEqual({
			from: "2026-11-28",
			to: "2026-12-05",
		});
	});

	it.each([
		["erp_not_configured", true],
		["erp_disabled", true],
		["erp_no_stores", true],
		["erp_unavailable", false],
	])("%s needs setup: %s", (code, expected) => {
		expect(needsSysmoSetup(problem(code))).toBe(expected);
	});

	it("an unknown error does not need setup", () => {
		expect(needsSysmoSetup(new Error("x"))).toBe(false);
	});
});
