import { SidebarProvider } from "@offer-hub/ui/components/sidebar";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { setPageCrumbs } from "@/features/shell/breadcrumb-store";
import { ME, mockFetch, ok } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { SiteHeader } from "./index";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

const OWNER = {
	...ME.owner,
	permissions: {
		store: ["read", "create"],
		promotion: ["read"],
		report: ["read"],
	},
};

function render() {
	return renderWithProviders(
		<SidebarProvider>
			<SiteHeader />
		</SidebarProvider>,
	);
}

beforeEach(() => {
	resetAuthClientMock();
	setPageCrumbs(null);
	mockFetch({ "GET /v1/me": () => ok(OWNER) });
});

describe("SiteHeader", () => {
	it("opens ⌘K and goes to a screen or action allowed for the user", async () => {
		render();
		const user = userEvent.setup();
		await user.keyboard("{Control>}k{/Control}");
		const dialog = await screen.findByRole("dialog");
		await waitFor(() =>
			expect(within(dialog).getByText("Promoções")).toBeInTheDocument(),
		);
		expect(within(dialog).getByText("Cadastrar loja")).toBeInTheDocument();
		expect(
			within(dialog).queryByText("Cadastrar Totem"),
		).not.toBeInTheDocument();
		await user.click(within(dialog).getByText("Cadastrar loja"));
		expect(routerSpy.push).toHaveBeenCalledWith("/stores/new");
	});

	it("shows the crumbs a screen publishes", async () => {
		render();
		act(() =>
			setPageCrumbs({
				items: [{ title: "Lojas", href: "/stores" }],
				current: "Loja Centro",
			}),
		);
		expect((await screen.findAllByText("Loja Centro")).length).toBeGreaterThan(
			0,
		);
		expect(screen.getByRole("link", { name: "Lojas" })).toHaveAttribute(
			"href",
			"/stores",
		);
	});

	it("signs out from the account menu", async () => {
		authClientMock.signOut.mockImplementation(
			async (options?: { fetchOptions?: { onSuccess?: () => void } }) => {
				options?.fetchOptions?.onSuccess?.();
				return { data: {}, error: null };
			},
		);
		render();
		const user = userEvent.setup();
		await user.click(
			screen.getByRole("button", { name: "Abrir menu da conta" }),
		);
		expect(await screen.findByText("ana@mercado.com.br")).toBeInTheDocument();
		expect(await screen.findByText("Proprietário")).toBeInTheDocument();
		await user.click(screen.getByRole("menuitem", { name: "Sair da conta" }));
		expect(routerSpy.push).toHaveBeenCalledWith("/login");
	});
});
