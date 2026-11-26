export const LOGO_TYPES = [
	"image/png",
	"image/jpeg",
	"image/webp",
	"image/svg+xml",
] as const;
export const LOGO_ACCEPT = LOGO_TYPES.join(",");
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

/** Client-side check before the upload (the API checks again). */
export function logoFileError(file: {
	type: string;
	size: number;
}): "type" | "size" | null {
	if (!(LOGO_TYPES as readonly string[]).includes(file.type)) return "type";
	if (file.size > LOGO_MAX_BYTES) return "size";
	return null;
}
