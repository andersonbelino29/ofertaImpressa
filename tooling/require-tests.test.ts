import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { hasLogic, isCandidate, untested } from "./require-tests";

function tree(files: Record<string, string>) {
	const root = mkdtempSync(join(tmpdir(), "require-tests-"));
	mkdirSync(join(root, "packages"));
	mkdirSync(join(root, "apps"));
	for (const [path, content] of Object.entries(files)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), content);
	}
	return root;
}

describe("hasLogic", () => {
	it("is false for type-only files and constants", () => {
		expect(hasLogic("export type A = { run(): void };")).toBe(false);
		expect(hasLogic("export interface P { f: (a: string) => void }")).toBe(
			false,
		);
		expect(hasLogic('export const tag = { name: "Stores" };')).toBe(false);
	});

	it("is true for functions, arrows and classes", () => {
		expect(hasLogic("export function f() {}")).toBe(true);
		expect(hasLogic("export const f = () => 1;")).toBe(true);
		expect(hasLogic("export class E extends Error {}")).toBe(true);
	});
});

describe("isCandidate", () => {
	it("skips tests, declarations and barrels", () => {
		expect(isCandidate("a/b.ts")).toBe(true);
		expect(isCandidate("a/b.test.ts")).toBe(false);
		expect(isCandidate("a/b.d.ts")).toBe(false);
		expect(isCandidate("a/index.ts")).toBe(false);
		expect(isCandidate("a/b.tsx")).toBe(false);
	});
});

describe("untested", () => {
	it("lists files with logic and no sibling test in core, infra and api modules", () => {
		const root = tree({
			"packages/stores/src/core/cnpj.ts": "export function f() {}",
			"packages/stores/src/core/ports.ts": "export type P = {};",
			"packages/stores/src/core/region.ts": "export const r = () => 1;",
			"packages/stores/src/core/region.test.ts": "",
			"packages/stores/src/infra/repo.ts": "export class R {}",
			"packages/stores/src/other/skip.ts": "export function f() {}",
			"apps/api-platform/src/modules/x/x.routes.ts": "export function f() {}",
			"apps/platform/src/modules/y.ts": "export function f() {}",
		});
		expect(untested(root)).toEqual([
			"apps/api-platform/src/modules/x/x.routes.ts",
			"packages/stores/src/core/cnpj.ts",
			"packages/stores/src/infra/repo.ts",
		]);
	});
});
