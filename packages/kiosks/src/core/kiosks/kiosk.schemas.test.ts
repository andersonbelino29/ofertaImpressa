import { describe, expect, it } from "bun:test";
import {
	kioskActivationInputSchema,
	kioskInputSchema,
	kioskPatchSchema,
	kioskStatusInputSchema,
} from "./kiosk.schemas";

const storeId = "0198a8d1-7f00-7000-8000-000000000001";

describe("kioskInputSchema", () => {
	it("fills the defaults of the device", () => {
		expect(kioskInputSchema.parse({ storeId, name: "  Totem 1 " })).toEqual({
			storeId,
			name: "Totem 1",
			printerModel: "Epson TM-T20X",
			screenInches: 15.6,
			orientation: "vertical",
			paperWidth: 80,
		});
	});

	it("explains every invalid field in Portuguese", () => {
		const result = kioskInputSchema.safeParse({
			storeId: "x",
			name: "",
			printerModel: "HP",
			screenInches: 3,
			orientation: "diagonal",
			paperWidth: 60,
		});
		expect(result.success).toBe(false);
		const messages = Object.fromEntries(
			result.error?.issues.map((i) => [i.path.join("."), i.message]) ?? [],
		);
		expect(messages).toEqual({
			storeId: "Selecione a loja.",
			name: "Informe o nome do Totem.",
			printerModel: "Escolha um modelo de impressora.",
			screenInches: "Informe entre 7 e 100 polegadas.",
			orientation: "Escolha a posição.",
			paperWidth: "Escolha 58 ou 80 mm.",
		});
	});

	it("limits the name to 40 characters", () => {
		expect(
			kioskInputSchema.safeParse({ storeId, name: "x".repeat(41) }).success,
		).toBe(false);
	});
});

describe("kioskPatchSchema", () => {
	it("accepts any subset without defaults", () => {
		expect(kioskPatchSchema.parse({ paperWidth: 58 })).toEqual({
			paperWidth: 58,
		});
	});
});

describe("kioskActivationInputSchema", () => {
	it("needs a plan and a payment method", () => {
		expect(
			kioskActivationInputSchema.parse({
				plan: "annual",
				paymentMethod: "debit_card",
			}),
		).toEqual({ plan: "annual", paymentMethod: "debit_card" });
		const result = kioskActivationInputSchema.safeParse({});
		expect(result.error?.issues.map((i) => i.message)).toEqual([
			"Escolha o plano.",
			"Escolha a forma de pagamento.",
		]);
	});
});

describe("kioskStatusInputSchema", () => {
	it("only active or inactive", () => {
		expect(kioskStatusInputSchema.safeParse({ status: "active" }).success).toBe(
			true,
		);
		expect(
			kioskStatusInputSchema.safeParse({ status: "pending_activation" })
				.success,
		).toBe(false);
	});
});
