import { describe, expect, it } from "bun:test";
import { ANY_CREDENTIAL, anyOf, USER_SESSION } from "./security";

describe("security requirements", () => {
	it("builds one alternative per scheme", () => {
		expect(anyOf("bearerAuth")).toEqual([{ bearerAuth: [] }]);
		expect(ANY_CREDENTIAL).toHaveLength(3);
		expect(USER_SESSION).toEqual([{ cookieAuth: [] }, { bearerAuth: [] }]);
	});
});
