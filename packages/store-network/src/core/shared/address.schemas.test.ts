import { describe, expect, it } from "bun:test";
import { z } from "zod";
import {
	addressInputFields,
	optionalText,
	requiredText,
} from "./address.schemas";

describe("address schemas", () => {
	it("optional text trims and turns empty into null", () => {
		const schema = optionalText(5);
		expect(schema.parse("  ab ")).toBe("ab");
		expect(schema.parse("")).toBeNull();
		expect(schema.parse(undefined)).toBeUndefined();
		expect(schema.safeParse("123456").success).toBe(false);
	});

	it("required text carries its message", () => {
		const result = requiredText(10, "Informe o nome.").safeParse(" ");
		expect(result.error?.issues[0]?.message).toBe("Informe o nome.");
	});

	it("accepts a partial address with a known UF", () => {
		const schema = z.object(addressInputFields);
		expect(schema.parse({ city: "Itajaí", state: "SC" })).toEqual({
			city: "Itajaí",
			state: "SC",
		});
		expect(schema.safeParse({ state: "ZZ" }).success).toBe(false);
	});
});
