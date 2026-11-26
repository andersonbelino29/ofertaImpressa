import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluate, format, parseArgs, parseLcov, run } from "./coverage-gate";

const record = (file: string, lf: number, lh: number, fnf = 1, fnh = 1) =>
	`TN:\nSF:${file}\nFNF:${fnf}\nFNH:${fnh}\nLF:${lf}\nLH:${lh}\nend_of_record\n`;

const LCOV = [
	record("src/core/rule.ts", 10, 10),
	record("src/infra/repo.ts", 10, 9),
	record("src/testing/fake.ts", 10, 0, 1, 0),
	record("../db/src/schema.ts", 10, 0, 1, 0),
].join("");

const options = { strict: ["src/core/"], min: 90, root: "src/", exclude: [] };

describe("parseLcov", () => {
	it("reads lines and functions per file", () => {
		expect(parseLcov(LCOV)[1]).toEqual({
			file: "src/infra/repo.ts",
			lines: { found: 10, hit: 9 },
			functions: { found: 1, hit: 1 },
		});
	});
});

describe("evaluate", () => {
	it("passes when core is 100% and the rest meets the floor", () => {
		const results = evaluate(parseLcov(LCOV), options);
		expect(results.map((r) => [r.name, r.pass])).toEqual([
			["src/core/", true],
			["src/ (rest)", true],
		]);
	});

	it("ignores other workspaces and src/testing", () => {
		const [, rest] = evaluate(parseLcov(LCOV), options);
		expect(rest?.files.map((f) => f.file)).toEqual(["src/infra/repo.ts"]);
	});

	it("fails core under 100% and lists the file", () => {
		const lcov = LCOV + record("src/core/untested.ts", 4, 0, 1, 0);
		const results = evaluate(parseLcov(lcov), options);
		expect(results[0]?.pass).toBe(false);
		expect(format(results)).toContain("✗ src/core/");
		expect(format(results)).toContain("src/core/untested.ts");
	});

	it("fails the rest under the floor, counting functions too", () => {
		const lcov = record("src/infra/a.ts", 10, 10, 2, 1);
		const [rest] = evaluate(parseLcov(lcov), { ...options, strict: [] });
		expect(rest?.pass).toBe(false);
		expect(rest?.functions).toBe(50);
	});

	it("treats a scope without files as covered", () => {
		const [core] = evaluate([], options);
		expect(core?.pass).toBe(true);
	});

	it("honours --exclude", () => {
		const lcov = record("src/generated/x.ts", 10, 0);
		const [rest] = evaluate(parseLcov(lcov), {
			...options,
			exclude: ["src/generated/"],
		});
		expect(rest?.files).toHaveLength(0);
	});
});

describe("parseArgs", () => {
	it("reads every flag", () => {
		expect(
			parseArgs([
				"--strict",
				"src/core/",
				"--min",
				"80",
				"--lcov",
				"x.info",
				"--root",
				"lib/",
				"--exclude",
				"lib/gen/",
			]),
		).toEqual({
			strict: ["src/core/"],
			min: 80,
			lcov: "x.info",
			root: "lib/",
			exclude: ["lib/gen/"],
		});
	});

	it("rejects unknown flags, missing values and a bad --min", () => {
		expect(() => parseArgs(["--nope", "1"])).toThrow("Unknown flag");
		expect(() => parseArgs(["--min"])).toThrow("Missing value");
		expect(() => parseArgs(["--min", "abc"])).toThrow("number");
	});
});

describe("run", () => {
	const dir = mkdtempSync(join(tmpdir(), "gate-"));
	mkdirSync(join(dir, "node_modules/.cache/coverage"), { recursive: true });

	it("returns 0 when every scope passes", () => {
		writeFileSync(join(dir, "node_modules/.cache/coverage/lcov.info"), LCOV);
		expect(run(["--strict", "src/core/"], dir)).toBe(0);
	});

	it("returns 1 when a scope fails", () => {
		writeFileSync(
			join(dir, "node_modules/.cache/coverage/lcov.info"),
			record("src/core/x.ts", 2, 1),
		);
		expect(run(["--strict", "src/core/"], dir)).toBe(1);
	});

	it("returns 1 when the lcov file is missing", () => {
		expect(run(["--lcov", "missing.info"], dir)).toBe(1);
	});
});
