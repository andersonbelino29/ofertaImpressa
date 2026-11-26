import { afterEach, describe, expect, it, vi } from "vitest";
import { printInIframe, printReceipt } from "./print";

const job = {
	id: "j-1",
	html: "<h1>OFERTAS DE HOJE</h1>",
	paperWidth: 80 as const,
};

afterEach(() => {
	window.ofertaHubStation = undefined;
});

describe("printReceipt", () => {
	it("uses the Electron bridge when present", async () => {
		const printReceiptBridge = vi.fn(async () => ({
			status: "submitted" as const,
		}));
		window.ofertaHubStation = { printReceipt: printReceiptBridge };
		expect(await printReceipt(job)).toBe("submitted");
		expect(printReceiptBridge).toHaveBeenCalledWith(job);
	});

	it("unknown when the bridge answers nothing, failed when it throws", async () => {
		window.ofertaHubStation = {
			printReceipt: vi.fn(async () => undefined as never),
		};
		expect(await printReceipt(job)).toBe("unknown");
		window.ofertaHubStation = {
			printReceipt: vi.fn(async () => {
				throw new Error("printer");
			}),
		};
		expect(await printReceipt(job)).toBe("failed");
	});

	it("falls back to a hidden iframe and print()", async () => {
		vi.useFakeTimers();
		const pending = printInIframe(job);
		const frame = document.querySelector("iframe");
		expect(frame?.getAttribute("srcdoc")).toBe(job.html);
		const print = vi.fn();
		Object.defineProperty(frame, "contentWindow", {
			value: { focus: vi.fn(), print },
		});
		frame?.onload?.(new Event("load"));
		expect(await pending).toBe("submitted");
		expect(print).toHaveBeenCalled();
		vi.runAllTimers();
		expect(document.querySelector("iframe")).toBeNull();
		vi.useRealTimers();
	});

	it("failed when print() throws; printReceipt uses the iframe without bridge", async () => {
		const pending = printReceipt(job);
		const frame = document.querySelector("iframe");
		Object.defineProperty(frame, "contentWindow", {
			value: {
				focus: vi.fn(),
				print: () => {
					throw new Error("blocked");
				},
			},
		});
		frame?.onload?.(new Event("load"));
		expect(await pending).toBe("failed");
	});

	it("failed when the document cannot host the iframe", async () => {
		const broken = {
			document: {
				createElement: () => {
					throw new Error("no dom");
				},
			},
		} as unknown as Window;
		expect(await printReceipt(job, broken)).toBe("failed");
	});
});
