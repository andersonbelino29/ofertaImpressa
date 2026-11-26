import { DomainError } from "@offer-hub/kernel";

export const IMAGE_TYPES = {
	"image/png": "png",
	"image/jpeg": "jpg",
	"image/webp": "webp",
	"image/svg+xml": "svg",
} as const;

export type ImageType = keyof typeof IMAGE_TYPES;

/** 2 MB is plenty for a logo shown at most a few hundred pixels wide. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function startsWith(bytes: Uint8Array, signature: number[]) {
	return signature.every((byte, i) => bytes[i] === byte);
}

/** The real type of the bytes (magic numbers), not what the browser claimed. */
export function sniffImageType(bytes: Uint8Array): ImageType | null {
	if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return "image/png";
	if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
	if (
		startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
		startsWith(bytes.slice(8), [0x57, 0x45, 0x42, 0x50])
	)
		return "image/webp";
	const head = new TextDecoder().decode(bytes.slice(0, 512)).trimStart();
	if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(head))
		return "image/svg+xml";
	return null;
}

/** An SVG must not run code when opened directly from the API. */
function isSafeSvg(bytes: Uint8Array) {
	const text = new TextDecoder().decode(bytes);
	return !/<script|on[a-z]+\s*=|javascript:|<foreignObject/i.test(text);
}

/**
 * Validates an uploaded image: allowed type, real content and size.
 * `invalid_input` on the `file` field otherwise.
 */
export function assertImage(
	bytes: Uint8Array,
	options: { maxBytes?: number; allowSvg?: boolean } = {},
): { contentType: ImageType; extension: string } {
	const maxBytes = options.maxBytes ?? MAX_IMAGE_BYTES;
	const fail = (message: string, code: string) =>
		DomainError.invalidInput([{ path: "file", message, code }]);
	if (bytes.byteLength === 0) throw fail("Arquivo vazio.", "empty");
	if (bytes.byteLength > maxBytes)
		throw fail("A imagem deve ter no máximo 2 MB.", "too_large");
	const type = sniffImageType(bytes);
	if (!type || (type === "image/svg+xml" && options.allowSvg === false))
		throw fail("Envie uma imagem PNG, JPG, WEBP ou SVG.", "invalid_type");
	if (type === "image/svg+xml" && !isSafeSvg(bytes))
		throw fail("Este SVG contém scripts e não pode ser usado.", "unsafe");
	return { contentType: type, extension: IMAGE_TYPES[type] };
}
