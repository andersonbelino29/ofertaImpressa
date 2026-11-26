import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { parseJsonOutput, stripFences } from "./json-output";

const schema = z.object({ name: z.string() });

describe("stripFences", () => {
	it("removes ```json fences and keeps plain text", () => {
		expect(stripFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
		expect(stripFences("```\n[1]\n```")).toBe("[1]");
		expect(stripFences('  {"a":1} ')).toBe('{"a":1}');
	});
});

describe("parseJsonOutput", () => {
	it("parses and validates", () => {
		expect(parseJsonOutput('{"name":"x"}', schema)).toEqual({ name: "x" });
	});

	it("rejects text that is not JSON", () => {
		expect(() => parseJsonOutput("oops", schema)).toThrow(
			expect.objectContaining({ code: "ai_invalid_response" }),
		);
	});

	it("rejects JSON that does not match the schema", () => {
		expect(() => parseJsonOutput('{"name":1}', schema)).toThrow(
			expect.objectContaining({ code: "ai_invalid_response" }),
		);
	});
});
