import { renderHook } from "@testing-library/react";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { Providers } from "@/testing/render";
import { ApiError } from "./api-error";
import { useApiErrorToast } from "./use-api-error-toast";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

const show = () =>
	renderHook(() => useApiErrorToast(), { wrapper: Providers }).result.current;

describe("useApiErrorToast", () => {
	it("translates known codes and shows fix + support code with a copy action", () => {
		const writeText = vi.fn(async () => {});
		Object.assign(navigator, { clipboard: { writeText } });
		show()(
			new ApiError({
				code: "conflict",
				title: "x",
				status: 409,
				fix: "Inactivate the stores first.",
				requestId: "r1",
				traceId: "t1",
			}),
		);
		const [title, options] = vi.mocked(toast.error).mock
			.calls[0] as unknown as [
			string,
			{ description: string; action: { onClick: () => void } },
		];
		expect(title).toBe("Não foi possível salvar: conflito com outro cadastro.");
		expect(options.description).toBe(
			"Inactivate the stores first. — Código de suporte: r1 · t1",
		);
		options.action.onClick();
		expect(writeText).toHaveBeenCalledWith("r1 · t1");
	});

	it("uses the server title for unknown codes and no action without a support code", () => {
		show()(
			new ApiError({ code: "weird", title: "Something odd", status: 400 }),
		);
		const [title, options] = vi.mocked(toast.error).mock
			.calls[0] as unknown as [string, { action?: unknown }];
		expect(title).toBe("Something odd");
		expect(options.action).toBeUndefined();
	});

	it("wraps anything that isn't an ApiError as internal", () => {
		show()(new Error("boom"));
		expect(vi.mocked(toast.error).mock.calls[0]?.[0]).toBe(
			"Erro inesperado no servidor.",
		);
	});
});
