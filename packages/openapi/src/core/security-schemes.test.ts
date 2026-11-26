import { describe, expect, it } from "bun:test";
import {
	ANY_CREDENTIAL,
	anyOf,
	DEFAULT_API_KEY_HEADER,
	DEFAULT_SESSION_COOKIE,
	securitySchemes,
	USER_SESSION,
} from "./security-schemes";

describe("securitySchemes", () => {
	it("uses the Better Auth cookie and the x-api-key header by default", () => {
		const schemes = securitySchemes();
		expect(schemes.cookieAuth.name).toBe(DEFAULT_SESSION_COOKIE);
		expect(schemes.apiKeyAuth.name).toBe(DEFAULT_API_KEY_HEADER);
		expect(schemes.bearerAuth.scheme).toBe("bearer");
	});

	it("accepts a custom cookie name and api key header", () => {
		const schemes = securitySchemes({
			cookieName: "sid",
			apiKeyHeader: "x-key",
		});
		expect(schemes.cookieAuth.name).toBe("sid");
		expect(schemes.apiKeyAuth.name).toBe("x-key");
	});
});

describe("anyOf", () => {
	it("builds one alternative per scheme", () => {
		expect(anyOf("bearerAuth")).toEqual([{ bearerAuth: [] }]);
		expect(ANY_CREDENTIAL).toHaveLength(3);
		expect(USER_SESSION).toEqual([{ cookieAuth: [] }, { bearerAuth: [] }]);
	});
});
