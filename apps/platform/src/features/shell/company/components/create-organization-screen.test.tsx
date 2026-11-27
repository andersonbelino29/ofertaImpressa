import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { CreateOrganizationScreen } from "./create-organization-screen";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

beforeEach(resetAuthClientMock);

describe("CreateOrganizationScreen", () => {
	it("goes to market selection when the user already has a market", async () => {
		renderWithProviders(<CreateOrganizationScreen />);
		await waitFor(() =>
			expect(routerSpy.replace).toHaveBeenCalledWith("/select-organization"),
		);
	});

	it("asks for Nome do mercado and creates the account", async () => {
		authClientMock.organization.list.mockResolvedValue({
			data: [],
			error: null,
		});
		renderWithProviders(<CreateOrganizationScreen />);
		const user = userEvent.setup();
		const input = await screen.findByLabelText("Nome do mercado");
		await user.click(screen.getByRole("button", { name: "CRIAR MINHA CONTA" }));
		expect(
			await screen.findByText("Informe o nome do mercado."),
		).toBeInTheDocument();
		await user.type(input, "Mercado Central");
		await user.click(screen.getByRole("button", { name: "CRIAR MINHA CONTA" }));
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/dashboard"),
		);
		expect(authClientMock.organization.create).toHaveBeenCalledWith({
			name: "Mercado Central",
			slug: "mercado-central",
		});
	});

	it("keeps the form when the creation fails and offers a retry when the check fails", async () => {
		authClientMock.organization.list.mockResolvedValue({
			data: [],
			error: null,
		});
		authClientMock.organization.create.mockResolvedValue(
			authFailure("FORBIDDEN", 403),
		);
		const first = renderWithProviders(<CreateOrganizationScreen />);
		const user = userEvent.setup();
		await user.type(await screen.findByLabelText("Nome do mercado"), "Mercado");
		await user.click(screen.getByRole("button", { name: "CRIAR MINHA CONTA" }));
		await waitFor(() =>
			expect(authClientMock.organization.create).toHaveBeenCalled(),
		);
		expect(routerSpy.push).not.toHaveBeenCalled();
		first.unmount();

		authClientMock.organization.list.mockResolvedValue(authFailure("X", 500));
		renderWithProviders(<CreateOrganizationScreen />);
		await user.click(
			await screen.findByRole("button", { name: "Tentar de novo" }),
		);
		expect(authClientMock.organization.list).toHaveBeenCalledTimes(3);
	});
});
