#!/usr/bin/env bun
/**
 * Fails listing every `.ts` file with runtime logic that has no sibling test.
 *
 * Scanned: packages/<pkg>/src/{core,infra}/** and apps/api-<name>/src/modules/**.
 * "Runtime logic" = after Bun strips the types, the file still declares a
 * function, arrow function or class. Type-only files (ports.ts), barrels
 * (index.ts) and plain constants (tags, HTTP schemas) are skipped.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const transpiler = new Bun.Transpiler({ loader: "ts" });

const LOGIC = /\bfunction\b|=>|\bclass\b/;

export function hasLogic(source: string): boolean {
	const code = transpiler.transformSync(source);
	return LOGIC.test(code);
}

function walk(dir: string): string[] {
	if (!existsSync(dir)) return [];
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});
}

export function scanRoots(root: string): string[] {
	const roots: string[] = [];
	for (const pkg of readdirSync(join(root, "packages"))) {
		roots.push(join(root, "packages", pkg, "src", "core"));
		roots.push(join(root, "packages", pkg, "src", "infra"));
	}
	for (const app of readdirSync(join(root, "apps"))) {
		if (app.startsWith("api-"))
			roots.push(join(root, "apps", app, "src", "modules"));
	}
	return roots.filter((dir) => existsSync(dir));
}

export function isCandidate(path: string): boolean {
	return (
		path.endsWith(".ts") &&
		!path.endsWith(".test.ts") &&
		!path.endsWith(".d.ts") &&
		!path.endsWith("/index.ts")
	);
}

export function untested(root: string): string[] {
	return scanRoots(root)
		.flatMap(walk)
		.filter(isCandidate)
		.filter((path) => !existsSync(path.replace(/\.ts$/, ".test.ts")))
		.filter((path) => hasLogic(readFileSync(path, "utf8")))
		.map((path) => relative(root, path))
		.sort();
}

if (import.meta.main) {
	const root = join(import.meta.dir, "..");
	const missing = untested(root);
	if (missing.length > 0) {
		console.error(`✗ require-tests: ${missing.length} file(s) without a test`);
		for (const path of missing) console.error(`    ${path}`);
		process.exit(1);
	}
	console.log("✓ require-tests: every file with logic has a sibling test");
}
