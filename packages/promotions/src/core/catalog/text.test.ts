import { describe, expect, it } from "bun:test";
import { foldText } from "./text";

describe("foldText", () => {
	it.each<[string, string]>([
		[" Preço Ação ", "preco acao"],
		["AÇOUGUE", "acougue"],
		["Frios e Laticínios", "frios e laticinios"],
		["", ""],
	])("%p → %p", (value, expected) => {
		expect(foldText(value)).toBe(expected);
	});
});
