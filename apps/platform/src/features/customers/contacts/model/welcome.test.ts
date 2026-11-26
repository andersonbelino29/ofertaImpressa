import { describe, expect, it } from "vitest";
import {
	DEFAULT_WELCOME_MESSAGE,
	insertAt,
	missingPlaceholders,
	renderWelcomePreview,
} from "./welcome";

describe("welcome message", () => {
	it("renders the preview with the sample", () => {
		expect(
			renderWelcomePreview("Oi [NOME], bem-vindo ao [loja]!", {
				name: "Maria",
				store: "Mercado",
			}),
		).toBe("Oi Maria, bem-vindo ao Mercado!");
	});

	it("inserts a token at the caret or at the end", () => {
		expect(insertAt("Olá !", "[NOME]", 4, 4)).toEqual({
			body: "Olá [NOME]!",
			caret: 10,
		});
		expect(insertAt("Olá", "[LOJA]", null, null)).toEqual({
			body: "Olá[LOJA]",
			caret: 9,
		});
		expect(insertAt("abcdef", "X", 1, 3).body).toBe("aXdef");
		expect(insertAt("ab", "X", 9, 1).body).toBe("abX");
	});

	it("lists the missing placeholders", () => {
		expect(missingPlaceholders(DEFAULT_WELCOME_MESSAGE)).toEqual([]);
		expect(missingPlaceholders("Olá [nome]")).toEqual(["[LOJA]"]);
	});
});
