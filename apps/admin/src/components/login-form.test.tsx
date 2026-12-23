import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { OPS_TOKEN_STORAGE_KEY } from "@/lib/ops-token";
import { mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { LoginForm } from "./login-form";

describe("LoginForm", () => {
	it("logs in and stores the bearer token", async () => {
		mockFetch({
			"POST /v1/ops/login": () =>
				ok({
					token: "ops-token-abc",
					email: "ops@ofertahub.com",
					expiresAt: "2026-12-31T00:00:00.000Z",
				}),
		});
		renderWithProviders(<LoginForm />);
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("E-mail"), "ops@ofertahub.com");
		await user.type(screen.getByLabelText("Senha"), "segredo");
		await user.click(screen.getByRole("button", { name: "Entrar" }));

		await waitFor(() =>
			expect(sessionStorage.getItem(OPS_TOKEN_STORAGE_KEY)).toBe(
				"ops-token-abc",
			),
		);
		expect(routerSpy.replace).toHaveBeenCalledWith("/");
	});

	it("shows an error when credentials are rejected", async () => {
		mockFetch({
			"POST /v1/ops/login": () =>
				problem(401, "unauthenticated", { title: "Credenciais inválidas." }),
		});
		renderWithProviders(<LoginForm />);
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("E-mail"), "ops@ofertahub.com");
		await user.type(screen.getByLabelText("Senha"), "errada");
		await user.click(screen.getByRole("button", { name: "Entrar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Credenciais inválidas.",
		);
		expect(sessionStorage.getItem(OPS_TOKEN_STORAGE_KEY)).toBeNull();
	});
});
