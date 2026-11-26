import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const dir = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
	plugins: [react()],
	resolve: {
		alias: [
			{ find: /^@\//, replacement: `${dir("./src")}/` },
			{
				find: /^@offer-hub\/ui\//,
				replacement: `${dir("../../packages/ui/src")}/`,
			},
		],
	},
	test: {
		environment: "jsdom",
		globals: false,
		setupFiles: ["./src/testing/setup.ts"],
		include: ["src/**/*.test.{ts,tsx}"],
		exclude: ["src/features/_backup/**", "node_modules/**"],
		css: false,
		// same budget as the Bun suites: verify runs every package in parallel
		testTimeout: 30_000,
		coverage: {
			provider: "v8",
			reporter: ["text", "lcov"],
			reportsDirectory: "node_modules/.cache/coverage",
			include: [
				"src/lib/api/**",
				"src/features/shell/{list,states,forms,access}/**",
				"src/features/**/model/**",
				"src/features/**/api/**",
				"src/features/**/components/**",
			],
			exclude: [
				"**/*.test.{ts,tsx}",
				"src/features/_backup/**",
				// Screens from before the test gate, still without tests (baseline 0%).
				// TODO: raise to 70% — then remove these lines.
				"src/features/auth/components/**",
				"src/features/shell/company/components/**",
			],
			thresholds: {
				"src/lib/api/**": { lines: 90, functions: 90 },
				"src/features/shell/{list,access}/**": { lines: 90, functions: 90 },
				"src/features/shell/{states,forms}/**": { lines: 70, functions: 70 },
				"src/features/**/{model,api}/**": { lines: 90, functions: 90 },
				"src/features/**/components/**": { lines: 70, functions: 70 },
			},
		},
	},
});
