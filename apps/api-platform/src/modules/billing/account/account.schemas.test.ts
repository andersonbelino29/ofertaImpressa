import { describe, expect, it } from "bun:test";
import { accountSchema, toAccountResponse } from "./account.schemas";

describe("account response", () => {
	it.each([
		[new Date("2026-11-13T15:00:00.000Z"), "2026-11-13T15:00:00.000Z"],
		[null, null],
	])("trialEndsAt %s → %s", (trialEndsAt, expected) => {
		const response = toAccountResponse({
			status: "trialing",
			plan: "trial",
			trialEndsAt,
			daysLeft: 3,
			hasAccess: true,
			trialDays: 30,
		});
		expect(accountSchema.parse(response)).toEqual(response);
		expect(response.trialEndsAt).toBe(expected);
	});
});
