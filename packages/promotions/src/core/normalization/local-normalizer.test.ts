import { describe, expect, it } from "bun:test";
import { normalizeDescription } from "./local-normalizer";

describe("normalizeDescription", () => {
	it.each<[string, string]>([
		["CERV HEIN LN 330ML", "Cerveja Heineken Long Neck 330ml"],
		["REFR COCA LT 350ML", "Refrigerante Coca Lata 350ml"],
		["PIC BOV RESF KG", "Pic Bovina Resfriada Kg"],
		["FGO CONGELADO PCT 1KG", "Frango Congelado Pacote 1kg"],
		["ARROZ PARB LAGUNA 1KG", "Arroz Parboilizado Laguna 1kg"],
		["BEB.LAC. MORANGO 1L", "Bebida Láctea Morango 1l"],
		["MANTEIGA C/SAL 200G", "Manteiga Com Sal 200g"],
		["MANTEIGA S/SAL 200G", "Manteiga Sem Sal 200g"],
		["QUEIJO MUSS KG", "Queijo Mussarela Kg"],
		["  pão   francês  ", "Pão Francês"],
		["ÁGUA MINERAL", "Água Mineral"],
		["CERVEJA", "Cerveja"],
		["", ""],
	])("%s → %s", (value, expected) => {
		expect(normalizeDescription(value)).toBe(expected);
	});
});
