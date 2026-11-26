import type { PrintStatus } from "../types";

export type PrintPayload = { id: string; html: string; paperWidth: 58 | 80 };

/** @deprecated Use PrintPayload */
export type PrintJob = PrintPayload;

export type Printer = { print(payload: PrintPayload): Promise<PrintStatus> };

/** Bridge exposed by the Electron station app (silent print on the configured printer). */
export type OfertaHubStationBridge = {
	printReceipt(job: PrintJob): Promise<{ status: PrintStatus }>;
};

declare global {
	interface Window {
		ofertaHubStation?: OfertaHubStationBridge;
	}
}

/** Hidden iframe + `print()`: the browser cannot confirm the paper came out. */
export function printInIframe(
	job: PrintPayload,
	doc: Document = document,
): Promise<PrintStatus> {
	return new Promise((resolve) => {
		const frame = doc.createElement("iframe");
		frame.setAttribute("aria-hidden", "true");
		frame.title = "receipt";
		frame.style.cssText =
			"position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
		const cleanup = () => setTimeout(() => frame.remove(), 1000);
		frame.onload = () => {
			try {
				frame.contentWindow?.focus();
				frame.contentWindow?.print();
				resolve("submitted");
			} catch {
				resolve("failed");
			}
			cleanup();
		};
		frame.srcdoc = job.html;
		doc.body.appendChild(frame);
	});
}

function browserWindow(): Window | undefined {
	return typeof window === "undefined" ? undefined : window;
}

/**
 * Web / Capacitor stub until the native thermal plugin exists.
 * Prefers `window.ofertaHubStation` (Electron); otherwise logs and uses
 * a hidden iframe `print()` so browser/dev can still preview the receipt.
 */
function webPrinter(win?: Window): Printer {
	return {
		async print(payload) {
			const target = win ?? browserWindow();
			if (!target) return "failed";
			const bridge = target.ofertaHubStation;
			if (bridge?.printReceipt) {
				try {
					const result = await bridge.printReceipt(payload);
					return result?.status ?? "unknown";
				} catch {
					return "failed";
				}
			}
			console.info("[printer.print]", {
				id: payload.id,
				paperWidth: payload.paperWidth,
				htmlBytes: payload.html.length,
			});
			try {
				return await printInIframe(payload, target.document);
			} catch {
				return "failed";
			}
		},
	};
}

export function createWebPrinter(win?: Window): Printer {
	return webPrinter(win);
}

/** Electron bridge when present, otherwise the browser dialog. */
export async function printReceipt(
	job: PrintPayload,
	win?: Window,
): Promise<PrintStatus> {
	return createWebPrinter(win).print(job);
}
