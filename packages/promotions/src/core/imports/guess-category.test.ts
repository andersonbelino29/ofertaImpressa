import { describe, expect, it } from "bun:test";
import type { PromotionCategory } from "../catalog/categories";
import { guessCategory } from "./guess-category";

describe("guessCategory", () => {
	it.each<[string, PromotionCategory]>([
		["PIC BOV RESF KG", "acougue"],
		["FRALD BOV RESF KG", "acougue"],
		["COXA FRANGO KG", "acougue"],
		["LINGUICA TOSCANA", "acougue"],
		["CERV HEIN LN 330ML", "bebidas"],
		["REFR COCA 2L", "bebidas"],
		["Água Mineral 500ml", "bebidas"],
		["SUCO UVA 1L", "bebidas"],
		["PAO FRANCES KG", "padaria"],
		["Pão de Queijo", "padaria"],
		["BOLO CENOURA", "padaria"],
		["BAN CATURRA KG", "mercearia"],
		["BANANA CATURRA KG", "hortifruti"],
		["Maçã Gala", "hortifruti"],
		["TOMATE ITALIANO", "hortifruti"],
		["SABAO PO OMO 800G", "limpeza"],
		["DETERGENTE YPE", "limpeza"],
		["QUEIJO MUSS KG", "frios_laticinios"],
		["IOGURTE MORANGO", "frios_laticinios"],
		["REQUEIJAO CREMOSO", "frios_laticinios"],
		["CHOCOLATE AO LEITE", "frios_laticinios"],
		["WAFER CHOCOLATE", "bombonieri"],
		["Pipoca Doce", "bombonieri"],
		["Paçoca Rolha", "bebidas"],
		["ARROZ PARB LAGUNA 1KG", "mercearia"],
		["", "mercearia"],
	])("%s → %s", (description, expected) => {
		expect(guessCategory(description)).toBe(expected);
	});
});
