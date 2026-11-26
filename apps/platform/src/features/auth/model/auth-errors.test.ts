import { describe, expect, it } from "vitest";
import { authErrorKey } from "./auth-errors";

describe("authErrorKey", () => {
	it("maps Better Auth codes", () => {
		expect(authErrorKey({ code: "INVALID_EMAIL_OR_PASSWORD" })).toBe(
			"invalidCredentials",
		);
		expect(
			authErrorKey({ code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" }),
		).toBe("emailTaken");
		expect(authErrorKey({ code: "USER_ALREADY_EXISTS" })).toBe("emailTaken");
		expect(authErrorKey({ code: "PASSWORD_TOO_SHORT" })).toBe(
			"passwordTooShort",
		);
		expect(authErrorKey({ code: "INVALID_TOKEN" })).toBe("invalidToken");
		expect(authErrorKey({ code: "INVALID_PASSWORD" })).toBe("invalidPassword");
		expect(authErrorKey({ code: "RESET_PASSWORD_DISABLED" })).toBe(
			"resetDisabled",
		);
	});

	it("rate limit wins, unknown and null are generic", () => {
		expect(
			authErrorKey({ code: "INVALID_EMAIL_OR_PASSWORD", status: 429 }),
		).toBe("rateLimited");
		expect(authErrorKey({ code: "SOMETHING" })).toBe("generic");
		expect(authErrorKey({})).toBe("generic");
		expect(authErrorKey(null)).toBe("generic");
	});
});
