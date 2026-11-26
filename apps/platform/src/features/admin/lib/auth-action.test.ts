import { describe, expect, it } from "vitest";
import { AuthActionError, authActionCode, unwrap } from "./auth-action";

describe("unwrap", () => {
	it("returns the data or throws the error with its code", async () => {
		await expect(
			unwrap(Promise.resolve({ data: 1, error: null })),
		).resolves.toBe(1);
		const error = await unwrap(
			Promise.resolve({
				data: null,
				error: { code: "FORBIDDEN", message: "no", status: 403 },
			}),
		).catch((e) => e);
		expect(error).toBeInstanceOf(AuthActionError);
		expect(error).toMatchObject({
			code: "FORBIDDEN",
			status: 403,
			message: "no",
		});
		expect(authActionCode(error)).toBe("FORBIDDEN");
		expect(authActionCode(new Error("x"))).toBe("");
		expect(new AuthActionError({}).message).toBe("auth_error");
		expect(new AuthActionError({ code: "X" })).toMatchObject({
			message: "X",
			code: "X",
			status: 0,
		});
	});
});
