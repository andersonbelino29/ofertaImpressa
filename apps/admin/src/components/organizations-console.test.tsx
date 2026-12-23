import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { OPS_TOKEN_STORAGE_KEY } from "@/lib/ops-token";
import { list, mockFetch } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { OrganizationsConsole } from "./organizations-console";

beforeEach(() => {
	sessionStorage.setItem(OPS_TOKEN_STORAGE_KEY, "test-token");
});

describe("OrganizationsConsole", () => {
	it("redirects to login without a token", () => {
		sessionStorage.removeItem(OPS_TOKEN_STORAGE_KEY);
		mockFetch();
		renderWithProviders(<OrganizationsConsole />);
		expect(routerSpy.replace).toHaveBeenCalledWith("/login");
	});

	it("lists organizations when authenticated", async () => {
		mockFetch({
			"GET /v1/ops/organizations": () =>
				list([
					{
						id: "org-1",
						name: "Mercado Central",
						slug: "mercado-central",
						createdAt: "2026-01-01T00:00:00.000Z",
						ownerEmail: "dono@mercado.com",
						ownerName: "Dono",
						plan: "trial",
						status: "trialing",
						trialEndsAt: "2026-02-01T00:00:00.000Z",
						subscriptionUpdatedAt: null,
					},
				]),
		});
		renderWithProviders(<OrganizationsConsole />);
		expect(await screen.findByText("Mercado Central")).toBeInTheDocument();
		expect(screen.getByText("dono@mercado.com")).toBeInTheDocument();
		expect(screen.getByText("Teste grátis")).toBeInTheDocument();
		await waitFor(() =>
			expect(screen.queryByText("Carregando…")).not.toBeInTheDocument(),
		);
	});

	it("logs out and clears the token", async () => {
		mockFetch({
			"GET /v1/ops/organizations": () => list([]),
		});
		renderWithProviders(<OrganizationsConsole />);
		await waitFor(() =>
			expect(screen.queryByText("Carregando…")).not.toBeInTheDocument(),
		);
		const user = userEvent.setup();
		await user.click(screen.getByRole("button", { name: "Sair" }));
		expect(sessionStorage.getItem(OPS_TOKEN_STORAGE_KEY)).toBeNull();
		expect(routerSpy.replace).toHaveBeenCalledWith("/login");
	});
});
