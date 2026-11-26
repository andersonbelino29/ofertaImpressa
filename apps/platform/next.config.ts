import path from "node:path";
import { fileURLToPath } from "node:url";
import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";
import type { NextConfig } from "next";

const withVarlock = varlockNextConfigPlugin();

const requestConfigPath = "./src/i18n/request.ts";
const requestConfigAbsolute = path.join(
	path.dirname(fileURLToPath(import.meta.url)),
	"src/i18n/request.ts",
);

const nextConfig: NextConfig = {
	typedRoutes: true,
	// Area packages ship TypeScript source (schemas and labels used by the screens).
	transpilePackages: [
		"@offer-hub/ui",
		"@offer-hub/kernel",
		"@offer-hub/auth",
		"@offer-hub/promotions",
		"@offer-hub/kiosks",
		"@offer-hub/crm",
	],
	reactCompiler: true,
	experimental: {
		authInterrupts: true,
	},
	output: "standalone",
	turbopack: {
		resolveAlias: {
			"next-intl/config": requestConfigPath,
		},
	},
	webpack: (config) => {
		config.resolve ??= {};
		config.resolve.alias ??= {};
		(config.resolve.alias as Record<string, string>)["next-intl/config"] =
			requestConfigAbsolute;
		return config;
	},
};

const withVarlockConfig = withVarlock(nextConfig);

export default async function config(
	phase: string,
	defaults: { defaultConfig: NextConfig },
) {
	const resolved = await withVarlockConfig(phase, defaults);
	// Varlock's loader livelocks Turbopack while it compiles the Next 16 proxy.
	// Keep it for browser bundles, where public env values are inlined.
	const glob = "*.{js,jsx,ts,tsx,mjs,mts}";
	const rules = resolved.turbopack?.rules;
	const rule = rules?.[glob];
	if (
		rule &&
		typeof rule === "object" &&
		!Array.isArray(rule) &&
		"loaders" in rule
	) {
		rules[glob] = { ...rule, condition: "browser" };
	}
	return resolved;
}
