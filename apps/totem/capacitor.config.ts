import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Live reload on device: set CAP_LIVE_RELOAD_URL (e.g. http://10.0.2.2:5173)
 * before `android:sync` / `android:dev`. Omit in production builds.
 */
const liveReload = process.env.CAP_LIVE_RELOAD_URL?.trim();

const config: CapacitorConfig = {
	appId: "br.com.ofertahub.totem",
	appName: "Oferta Impressa Totem",
	webDir: "out",
	server: liveReload
		? {
				url: liveReload,
				cleartext: true,
			}
		: undefined,
	android: {
		allowMixedContent: true,
	},
};

export default config;
