import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const dir = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
	plugins: [react()],
	resolve: {
		alias: [
			{
				find: /^@offer-hub\/ui\//,
				replacement: `${dir("../ui/src")}/`,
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
		pool: "forks",
		maxWorkers: 2,
	},
});
