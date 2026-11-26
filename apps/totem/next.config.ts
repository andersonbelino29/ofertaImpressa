import type { NextConfig } from "next";

/**
 * Static export for Capacitor (`webDir: out`). No Node server on the device.
 */
const nextConfig: NextConfig = {
	output: "export",
	// Capacitor WebView resolves directory index files more reliably.
	trailingSlash: true,
	images: { unoptimized: true },
	transpilePackages: [
		"@offer-hub/ui",
		"@offer-hub/kiosk-station",
		"@offer-hub/kiosks",
		"@offer-hub/kernel",
	],
	reactCompiler: true,
};

export default nextConfig;
