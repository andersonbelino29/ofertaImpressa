import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { DomainError } from "../errors/domain-error";
import { parse } from "./parse";

const schema = z.object({
	name: z.string().min(2),
	items: z.array(z.number()),
});

describe("parse", () => {
	it("returns the parsed value", () => {
		expect(parse(schema, { name: "ok", items: [1] })).toEqual({
			name: "ok",
			items: [1],
		});
	});

	it("throws invalid_input with dotted paths and zod codes", () => {
		try {
			parse(schema, { name: "x", items: [1, "2"] });
			throw new Error("expected a failure");
		} catch (error) {
			expect(error).toBeInstanceOf(DomainError);
			const domain = error as DomainError;
			expect(domain.code).toBe("invalid_input");
			expect(domain.status).toBe(400);
			expect(domain.errors?.map((e) => [e.path, e.code])).toEqual([
				["name", "too_small"],
				["items.1", "invalid_type"],
			]);
		}
	});
});
