import { Capacitor } from "@capacitor/core";

/**
 * Keep the screen on and hide system bars on Android.
 * Device Owner lock-task / kiosk mode is documented in README — not enabled here.
 */
export async function enterImmersiveMode(): Promise<void> {
	if (!Capacitor.isNativePlatform()) return;
	try {
		document.documentElement.requestFullscreen?.().catch(() => undefined);
	} catch {
		// WebView may ignore fullscreen; Android theme handles immersive flags.
	}
}
