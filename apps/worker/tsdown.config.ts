import { defineConfig } from "tsdown";

export default defineConfig({
	entry: "./src/index.ts",
	format: "esm",
	outDir: "./dist",
	clean: true,
	deps: {
		// Bun builtins resolve at runtime in the Bun image — keep them external.
		neverBundle: ["bun"],
		alwaysBundle: [/@offer-hub\/.*/],
	},
});
