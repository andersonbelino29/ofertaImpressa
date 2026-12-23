import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";
import type { NextConfig } from "next";

const withVarlock = varlockNextConfigPlugin();

const nextConfig: NextConfig = {
	transpilePackages: ["@offer-hub/ui", "@offer-hub/kernel"],
	reactCompiler: true,
	output: "standalone",
};

const withVarlockConfig = withVarlock(nextConfig);

export default async function config(
	phase: string,
	defaults: { defaultConfig: NextConfig },
) {
	const resolved = await withVarlockConfig(phase, defaults);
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
