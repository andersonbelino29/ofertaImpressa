import { describe, expect, it } from "bun:test";
import { DomainError } from "../testing/test-app";
import { AppError } from "./app-error";
import { toProblem } from "./to-problem";

const authError = (code: string, status: number, retryAfter?: number) =>
	Object.assign(new Error(code), {
		name: "AuthError",
		code,
		status,
		retryAfter,
	});

describe("toProblem", () => {
	it("covers every code in the table", () => {
		const cases: [unknown, string | undefined, number, string][] = [
			[{ all: [] }, "VALIDATION", 400, "invalid_input"],
			[new Error("x"), "PARSE", 400, "invalid_input"],
			[authError("unauthenticated", 401), undefined, 401, "unauthenticated"],
			[authError("invalid_api_key", 401), undefined, 401, "invalid_api_key"],
			[authError("forbidden", 403), undefined, 403, "forbidden"],
			[
				authError("no_active_organization", 403),
				undefined,
				403,
				"no_active_organization",
			],
			[authError("not_a_member", 403), undefined, 403, "not_a_member"],
			[AppError.notFound(), undefined, 404, "not_found"],
			[new Error("x"), "NOT_FOUND", 404, "route_not_found"],
			[AppError.conflict("dup"), undefined, 409, "conflict"],
			[authError("rate_limited", 429, 30), undefined, 429, "rate_limited"],
			[new DomainError("conflict", "taken"), undefined, 409, "conflict"],
			[
				new DomainError("insufficient_balance", "no money"),
				undefined,
				400,
				"insufficient_balance",
			],
			[new Error("boom"), undefined, 500, "internal"],
		];
		for (const [error, elysiaCode, status, code] of cases) {
			const { problem } = toProblem(error, elysiaCode);
			expect([problem.status, problem.code]).toEqual([status, code]);
		}
	});

	it("keeps the message of a coded error with an explicit 5xx, without details", () => {
		const error = Object.assign(
			new DomainError("ai_not_configured", "IA não configurada."),
			{ status: 503, fix: "Configure a chave.", details: { secret: "x" } },
		);
		const { problem } = toProblem(error);
		expect(problem).toMatchObject({
			status: 503,
			code: "ai_not_configured",
			title: "IA não configurada.",
			fix: "Configure a chave.",
		});
		expect(problem.details).toBeUndefined();
	});

	it("still hides unexpected 5xx errors", () => {
		const { problem } = toProblem(
			Object.assign(new Error("db password leaked"), {
				code: "x",
				status: 500,
			}),
		);
		expect(problem.code).toBe("internal");
		expect(problem.title).toBe("Internal server error");
		const plain = toProblem(new Error("secret"));
		expect(plain.problem.title).toBe("Internal server error");
	});

	it("adds Retry-After for rate limits", () => {
		expect(
			toProblem(authError("rate_limited", 429, 30)).headers["retry-after"],
		).toBe("30");
	});

	it("maps Better Auth APIError by status", () => {
		const error = Object.assign(new Error("Forbidden"), {
			name: "APIError",
			statusCode: 403,
			body: { code: "USER_NOT_MEMBER_OF_ORGANIZATION" },
		});
		const { problem } = toProblem(error);
		expect(problem).toMatchObject({
			status: 403,
			code: "forbidden",
			details: { authCode: "USER_NOT_MEMBER_OF_ORGANIZATION" },
		});
	});

	it("uses a configurable docs base URL", () => {
		const { problem } = toProblem(AppError.notFound(), undefined, {
			errorsBaseUrl: "https://example.dev/e",
		});
		expect(problem.type).toBe("https://example.dev/e/not_found");
	});
});

describe("toProblem with a context error", () => {
	it("keeps the status, fix and field errors (with their code)", () => {
		const error = Object.assign(new Error("Store code already in use"), {
			name: "DomainError",
			code: "conflict",
			status: 409,
			fix: "Pick another code.",
			errors: [{ path: "code", message: "taken", code: "taken" }],
		});
		const { problem } = toProblem(error);
		expect(problem).toMatchObject({
			status: 409,
			code: "conflict",
			fix: "Pick another code.",
			errors: [{ path: "code", message: "taken", code: "taken" }],
		});
	});
});
