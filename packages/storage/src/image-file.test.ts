import { describe, expect, it } from "bun:test";
import { assertImage, sniffImageType } from "./image-file";
import { TINY_PNG } from "./testing";

const text = (s: string) => new TextEncoder().encode(s);

describe("sniffImageType", () => {
	it("recognizes PNG, JPEG, WEBP and SVG by content", () => {
		expect(sniffImageType(TINY_PNG)).toBe("image/png");
		expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
			"image/jpeg",
		);
		expect(sniffImageType(text("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
		expect(
			sniffImageType(text('<?xml version="1.0"?>\n<svg xmlns="x"></svg>')),
		).toBe("image/svg+xml");
		expect(sniffImageType(text("GIF89a"))).toBeNull();
	});
});

describe("assertImage", () => {
	it("returns the real type and extension", () => {
		expect(assertImage(TINY_PNG)).toEqual({
			contentType: "image/png",
			extension: "png",
		});
	});

	it.each([
		[new Uint8Array(), "empty"],
		[new Uint8Array(10), "invalid_type"],
		[text("<svg onload=alert(1)></svg>"), "unsafe"],
	])("refuses invalid files (%#)", (bytes, code) => {
		expect(() => assertImage(bytes)).toThrow(
			expect.objectContaining({
				code: "invalid_input",
				errors: [expect.objectContaining({ path: "file", code })],
			}),
		);
	});

	it("refuses files over the limit and SVG when not allowed", () => {
		expect(() => assertImage(TINY_PNG, { maxBytes: 10 })).toThrow(
			expect.objectContaining({
				errors: [expect.objectContaining({ code: "too_large" })],
			}),
		);
		expect(() => assertImage(text("<svg></svg>"), { allowSvg: false })).toThrow(
			expect.objectContaining({
				errors: [expect.objectContaining({ code: "invalid_type" })],
			}),
		);
	});
});
