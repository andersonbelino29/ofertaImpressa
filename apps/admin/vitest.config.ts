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
		css: false,
		testTimeout: 30_000,
		coverage: {
			provider: "v8",
			reporter: ["text", "lcov"],
			reportsDirectory: "node_modules/.cache/coverage",
			include: ["src/model/**", "src/components/**", "src/lib/**"],
			exclude: ["**/*.test.{ts,tsx}"],
			thresholds: {
				"src/model/**": { lines: 90, functions: 90 },
				"src/components/login-form.tsx": { lines: 90, functions: 90 },
				"src/components/organizations-console.tsx": {
					lines: 40,
					functions: 35,
				},
			},
		},
	},
});
