/**
 * `CORS_ORIGIN` may be one URL or a comma-separated list (platform + Totem in
 * local dev: `http://localhost:3001,http://localhost:5173`).
 */
export function parseCorsOrigins(value: string): string | string[] {
	const origins = value
		.split(",")
		.map((part) => part.trim())
		.filter(Boolean);
	if (origins.length === 0) return value.trim();
	return origins.length === 1 ? (origins[0] as string) : origins;
}
