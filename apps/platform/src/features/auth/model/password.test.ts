import { describe, expect, it } from "vitest";
import {
	PASSWORD_MIN_LENGTH,
	passwordMeetsAllRules,
	passwordRuleMet,
	passwordStrength,
} from "./password";

describe("password rules", () => {
	it("checks each rule", () => {
		expect(passwordRuleMet("length", "a".repeat(PASSWORD_MIN_LENGTH))).toBe(
			true,
		);
		expect(passwordRuleMet("length", "a".repeat(PASSWORD_MIN_LENGTH - 1))).toBe(
			false,
		);
		expect(passwordRuleMet("lower", "A1!a")).toBe(true);
		expect(passwordRuleMet("upper", "abc")).toBe(false);
		expect(passwordRuleMet("number", "abc1")).toBe(true);
		expect(passwordRuleMet("special", "abc")).toBe(false);
	});

	it("needs all rules and grades the strength", () => {
		expect(passwordMeetsAllRules("Mercado@2026")).toBe(true);
		expect(passwordMeetsAllRules("mercado2026")).toBe(false);
		expect(passwordStrength("")).toBe(0);
		expect(passwordStrength("ab")).toBe(0);
		expect(passwordStrength("aB")).toBe(1);
		expect(passwordStrength("aB1")).toBe(2);
		expect(passwordStrength("Mercado@2026")).toBe(3);
	});
});
