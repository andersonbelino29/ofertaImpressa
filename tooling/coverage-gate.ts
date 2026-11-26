#!/usr/bin/env bun
/**
 * Coverage gate. Reads an lcov file and fails when a scope is under its floor.
 *
 *   bun ../../tooling/coverage-gate.ts --strict src/core/ --min 90
 *
 * --lcov <path>      lcov file (default node_modules/.cache/coverage/lcov.info)
 * --strict <prefix>  files under this prefix need 100% lines and functions (repeatable)
 * --min <n>          floor for every other own file (default 90)
 * --root <prefix>    own files start with this prefix (default src/); other
 *                    workspaces loaded by the tests are ignored
 * --exclude <prefix> ignore files under this prefix (repeatable; src/testing/ always)
 *
 * Prints ✓/✗ per scope and the files that pull a failing scope down.
 */
import { existsSync, readFileSync } from "node:fs";

export type FileCoverage = {
	file: string;
	lines: { found: number; hit: number };
	functions: { found: number; hit: number };
};

export type GateOptions = {
	strict: string[];
	min: number;
	root: string;
	exclude: string[];
};

export type ScopeResult = {
	name: string;
	floor: number;
	lines: number;
	functions: number;
	files: FileCoverage[];
	pass: boolean;
};

export function parseLcov(text: string): FileCoverage[] {
	const files: FileCoverage[] = [];
	let current: FileCoverage | undefined;
	for (const raw of text.split("\n")) {
		const line = raw.trim();
		if (line.startsWith("SF:")) {
			current = {
				file: line.slice(3),
				lines: { found: 0, hit: 0 },
				functions: { found: 0, hit: 0 },
			};
		} else if (current && line.startsWith("LF:")) {
			current.lines.found = Number(line.slice(3));
		} else if (current && line.startsWith("LH:")) {
			current.lines.hit = Number(line.slice(3));
		} else if (current && line.startsWith("FNF:")) {
			current.functions.found = Number(line.slice(4));
		} else if (current && line.startsWith("FNH:")) {
			current.functions.hit = Number(line.slice(4));
		} else if (current && line === "end_of_record") {
			files.push(current);
			current = undefined;
		}
	}
	return files;
}

const percent = (hit: number, found: number) =>
	found === 0 ? 100 : (hit / found) * 100;

function scope(name: string, floor: number, files: FileCoverage[]) {
	const sum = (pick: (f: FileCoverage) => { found: number; hit: number }) =>
		files.reduce(
			(acc, f) => ({
				found: acc.found + pick(f).found,
				hit: acc.hit + pick(f).hit,
			}),
			{ found: 0, hit: 0 },
		);
	const l = sum((f) => f.lines);
	const fn = sum((f) => f.functions);
	const lines = percent(l.hit, l.found);
	const functions = percent(fn.hit, fn.found);
	return {
		name,
		floor,
		lines,
		functions,
		files,
		pass: lines >= floor && functions >= floor,
	} satisfies ScopeResult;
}

export function evaluate(
	all: FileCoverage[],
	options: GateOptions,
): ScopeResult[] {
	const exclude = ["src/testing/", ...options.exclude];
	const own = all.filter(
		(f) =>
			f.file.startsWith(options.root) &&
			!exclude.some((prefix) => f.file.startsWith(prefix)),
	);
	const results = options.strict.map((prefix) =>
		scope(
			prefix,
			100,
			own.filter((f) => f.file.startsWith(prefix)),
		),
	);
	const rest = own.filter(
		(f) => !options.strict.some((prefix) => f.file.startsWith(prefix)),
	);
	results.push(scope(`${options.root} (rest)`, options.min, rest));
	return results;
}

export function format(results: ScopeResult[]): string {
	const out: string[] = [];
	for (const r of results) {
		const mark = r.pass ? "✓" : "✗";
		out.push(
			`${mark} ${r.name.padEnd(18)} lines ${r.lines.toFixed(2)}%  functions ${r.functions.toFixed(2)}%  (floor ${r.floor}%, ${r.files.length} files)`,
		);
		if (r.pass) continue;
		for (const f of r.files) {
			const lines = percent(f.lines.hit, f.lines.found);
			const functions = percent(f.functions.hit, f.functions.found);
			if (lines < r.floor || functions < r.floor) {
				out.push(
					`    ${f.file}  lines ${lines.toFixed(1)}%  functions ${functions.toFixed(1)}%`,
				);
			}
		}
	}
	return out.join("\n");
}

export function parseArgs(argv: string[]): GateOptions & { lcov: string } {
	const options = {
		lcov: "node_modules/.cache/coverage/lcov.info",
		strict: [] as string[],
		min: 90,
		root: "src/",
		exclude: [] as string[],
	};
	for (let i = 0; i < argv.length; i++) {
		const value = argv[i + 1];
		const flag = argv[i];
		if (value === undefined) throw new Error(`Missing value for ${flag}`);
		if (flag === "--lcov") options.lcov = value;
		else if (flag === "--strict") options.strict.push(value);
		else if (flag === "--min") options.min = Number(value);
		else if (flag === "--root") options.root = value;
		else if (flag === "--exclude") options.exclude.push(value);
		else throw new Error(`Unknown flag ${flag}`);
		i++;
	}
	if (Number.isNaN(options.min)) throw new Error("--min must be a number");
	return options;
}

export function run(argv: string[], cwd = process.cwd()): number {
	const options = parseArgs(argv);
	const path = `${cwd}/${options.lcov}`;
	if (!existsSync(path)) {
		console.error(`✗ coverage gate: ${options.lcov} not found in ${cwd}`);
		return 1;
	}
	const results = evaluate(parseLcov(readFileSync(path, "utf8")), options);
	const report = format(results);
	const ok = results.every((r) => r.pass);
	(ok ? console.log : console.error)(report);
	return ok ? 0 : 1;
}

if (import.meta.main) {
	process.exit(run(process.argv.slice(2)));
}
