import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { StoreMultiPicker } from "./store-multi-picker";

const stores = [
	{ id: "a", name: "Centro" },
	{ id: "b", name: "Bairro" },
];

describe("StoreMultiPicker", () => {
	it("lists the stores and selects all with TODAS AS LOJAS", async () => {
		mockFetch({ "GET /v1/stores": () => list(stores) });
		const onChange = vi.fn();
		renderWithProviders(<StoreMultiPicker value={[]} onChange={onChange} />);
		const trigger = screen.getByRole("button", { name: "Lojas" });
		expect(trigger).toHaveTextContent("Selecione uma ou mais lojas");
		await userEvent.click(trigger);
		await waitFor(() => expect(screen.getByText("Centro")).toBeInTheDocument());
		await userEvent.click(screen.getByText("TODAS AS LOJAS"));
		expect(onChange).toHaveBeenCalledWith(["a", "b"]);
		await userEvent.click(screen.getByText("Bairro"));
		expect(onChange).toHaveBeenLastCalledWith(["b"]);
	});

	it("says when there is no active store", async () => {
		mockFetch({ "GET /v1/stores": () => list([]) });
		renderWithProviders(
			<StoreMultiPicker value={[]} onChange={() => {}} stores={[]} invalid />,
		);
		const trigger = screen.getByRole("button", { name: "Lojas" });
		expect(trigger).toHaveAttribute("aria-invalid", "true");
		await userEvent.click(trigger);
		expect(
			await screen.findByText("Nenhuma loja ativa cadastrada."),
		).toBeInTheDocument();
	});
});
