import { SidebarProvider } from "@offer-hub/ui/components/sidebar";
import { TooltipProvider } from "@offer-hub/ui/components/tooltip";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { ActiveThemeProvider } from "@/features/shell/active-theme";
import { ME, mockFetch, ok } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { AppSidebar } from "./app-sidebar";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

function render() {
	return renderWithProviders(
		<ActiveThemeProvider>
			<TooltipProvider>
				<SidebarProvider>
					<AppSidebar />
				</SidebarProvider>
			</TooltipProvider>
		</ActiveThemeProvider>,
	);
}

beforeEach(() => {
	// jsdom has no Cookie Store API (theme and sidebar state cookies)
	vi.stubGlobal("cookieStore", {
		set: vi.fn(async () => {}),
		delete: vi.fn(async () => {}),
	});
	resetAuthClientMock();
	authClientMock.organization.list.mockResolvedValue({
		data: [
			{ id: "org-1", name: "Mercado Central", slug: "mercado-central" },
			{ id: "org-2", name: "Mercado Bairro", slug: "mercado-bairro" },
		],
		error: null,
	});
	mockFetch({
		"GET /v1/me": () =>
			ok({
				...ME.owner,
				permissions: { report: ["read"], store: ["read"], member: ["read"] },
			}),
	});
});

describe("AppSidebar", () => {
	it("shows the logo, the market, the allowed menu with section labels and the user role", async () => {
		render();
		expect(await screen.findByText("Mercado Central")).toBeInTheDocument();
		expect(screen.getByText("Mercado")).toBeInTheDocument();
		expect(await screen.findByText("Menu principal")).toBeInTheDocument();
		expect(screen.getByText("Administração")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
			"href",
			"/dashboard",
		);
		expect(screen.queryByText("Promoções")).not.toBeInTheDocument();
		expect(await screen.findByText("Proprietário")).toBeInTheDocument();
		expect(screen.getAllByRole("img", { name: "" }).length).toBeGreaterThan(0);
	});

	it("switches the active market", async () => {
		render();
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Trocar de mercado" }),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: /Mercado Bairro/ }),
		);
		await waitFor(() =>
			expect(authClientMock.organization.setActive).toHaveBeenCalledWith({
				organizationId: "org-2",
			}),
		);
	});

	it("opens the new market dialog", async () => {
		render();
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Trocar de mercado" }),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Novo mercado" }),
		);
		expect(await screen.findByLabelText("Nome do mercado")).toBeInTheDocument();
	});
});
