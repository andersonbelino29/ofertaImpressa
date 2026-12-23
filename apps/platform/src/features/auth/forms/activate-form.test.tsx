import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { savePendingSignup } from "@/features/auth/model/pending-signup";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { ActivateForm } from "./activate-form";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

describe("ActivateForm", () => {
	beforeEach(() => {
		resetAuthClientMock();
		sessionStorage.clear();
		savePendingSignup({
			email: "joao@mercado.com.br",
			marketName: "Mercado Central",
			whatsapp: "48999999999",
		});
	});

	it("verifies the OTP, creates the market and opens the dashboard", async () => {
		renderWithProviders(<ActivateForm email="joao@mercado.com.br" />);
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("Código de ativação"), "123456");
		await user.click(screen.getByRole("button", { name: "Ativar e entrar" }));
		await waitFor(() =>
			expect(authClientMock.emailOtp.verifyEmail).toHaveBeenCalledWith({
				email: "joao@mercado.com.br",
				otp: "123456",
			}),
		);
		await waitFor(() =>
			expect(authClientMock.organization.create).toHaveBeenCalledWith({
				name: "Mercado Central",
				slug: "mercado-central",
				metadata: { whatsapp: "48999999999" },
			}),
		);
		expect(routerSpy.push).toHaveBeenCalledWith("/dashboard");
		expect(sessionStorage.getItem("ofertahub.pending-signup.v1")).toBeNull();
	});

	it("shows an error when the code is wrong", async () => {
		authClientMock.emailOtp.verifyEmail.mockResolvedValueOnce(
			authFailure("INVALID_OTP", 400),
		);
		renderWithProviders(<ActivateForm email="joao@mercado.com.br" />);
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("Código de ativação"), "000000");
		await user.click(screen.getByRole("button", { name: "Ativar e entrar" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível ativar a conta com este código.",
		);
		expect(authClientMock.organization.create).not.toHaveBeenCalled();
	});

	it("resends a new code", async () => {
		renderWithProviders(<ActivateForm email="joao@mercado.com.br" />);
		await userEvent.click(
			screen.getByRole("button", { name: "Reenviar código" }),
		);
		await waitFor(() =>
			expect(authClientMock.emailOtp.sendVerificationOtp).toHaveBeenCalledWith({
				email: "joao@mercado.com.br",
				type: "email-verification",
			}),
		);
		expect(toast.success).toHaveBeenCalledWith("Novo código enviado.");
	});
});
