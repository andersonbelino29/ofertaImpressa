import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { SelectOrganizationScreen } from "./select-organization-screen";

const search = vi.hoisted(() => ({ value: "" }));
vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

beforeEach(() => {
	resetAuthClientMock();
	search.value = "";
	authClientMock.organization.list.mockResolvedValue({
		data: [
			{ id: "org-1", name: "Mercado Central", slug: "mercado-central" },
			{ id: "org-2", name: "Mercado Bairro", slug: "mercado-bairro" },
		],
		error: null,
	});
});

describe("SelectOrganizationScreen", () => {
	it("lists markets and activates the chosen one", async () => {
		search.value = "callbackUrl=/stores";
		renderWithProviders(<SelectOrganizationScreen />);
		const user = userEvent.setup();
		expect(
			await screen.findByRole("heading", {
				name: "Qual mercado você quer acessar?",
			}),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: /Mercado Bairro/ }));
		await waitFor(() =>
			expect(authClientMock.organization.setActive).toHaveBeenCalledWith({
				organizationId: "org-2",
			}),
		);
		await waitFor(() =>
			expect(routerSpy.replace).toHaveBeenCalledWith("/stores"),
		);
	});

	it("sends users without markets to create one", async () => {
		authClientMock.organization.list.mockResolvedValue({
			data: [],
			error: null,
		});
		renderWithProviders(<SelectOrganizationScreen />);
		await waitFor(() =>
			expect(routerSpy.replace).toHaveBeenCalledWith("/create-organization"),
		);
	});
});
