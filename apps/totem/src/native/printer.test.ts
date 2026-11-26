import { afterEach, describe, expect, it, vi } from "vitest";
import { createTotemPrinter } from "./printer";

const payload = {
	id: "journey-1",
	html: "<h1>OFERTAS DE HOJE</h1>",
	paperWidth: 80 as const,
};

afterEach(() => {
	window.ofertaHubStation = undefined;
	vi.restoreAllMocks();
});

describe("createTotemPrinter", () => {
	it("logs the payload and prints via iframe when no native bridge exists", async () => {
		const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
		const pending = createTotemPrinter().print(payload);
		const frame = document.querySelector("iframe");
		expect(frame?.getAttribute("srcdoc")).toBe(payload.html);
		Object.defineProperty(frame, "contentWindow", {
			value: { focus: vi.fn(), print: vi.fn() },
		});
		frame?.onload?.(new Event("load"));
		expect(await pending).toBe("submitted");
		expect(info).toHaveBeenCalledWith(
			"[printer.print]",
			expect.objectContaining({ id: payload.id, paperWidth: 80 }),
		);
	});
});
