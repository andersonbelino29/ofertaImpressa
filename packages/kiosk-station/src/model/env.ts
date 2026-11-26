/** True under Vitest / NODE_ENV=test — avoids Vite-only `import.meta.env`. */
export function isTestEnv(): boolean {
	return (
		(typeof process !== "undefined" && process.env.NODE_ENV === "test") ||
		(typeof import.meta !== "undefined" &&
			(import.meta as ImportMeta & { env?: { MODE?: string } }).env?.MODE ===
				"test")
	);
}
