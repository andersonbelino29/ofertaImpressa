import {
	createWebPrinter,
	type Printer,
	type PrintPayload,
} from "@offer-hub/kiosk-station";

/**
 * Thermal printer entry point for the Totem.
 * Web: fake (log + iframe preview). Native plugin will replace this later.
 */
export function createTotemPrinter(): Printer {
	const web = createWebPrinter();
	return {
		async print(payload: PrintPayload) {
			return web.print(payload);
		},
	};
}
