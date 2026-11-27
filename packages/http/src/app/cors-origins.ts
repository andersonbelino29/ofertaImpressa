/**
 * `CORS_ORIGIN` may be one URL or a comma-separated list
 * (platform + Totem Capacitor: `https://hml…,https://localhost,capacitor://localhost`).
 */
export function parseCorsOrigins(value: string): string | string[] {
	const origins = value
		.split(",")
		.map((part) => part.trim())
		.filter(Boolean);
	if (origins.length === 0) return value.trim();
	return origins.length === 1 ? (origins[0] as string) : origins;
}

/** Flat list for Better Auth `trustedOrigins` and similar allow-lists. */
export function corsOriginList(value: string): string[] {
	const parsed = parseCorsOrigins(value);
	return Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
}

/** First origin — used as the public web base (e.g. invitation links). */
export function primaryCorsOrigin(value: string): string {
	return corsOriginList(value)[0] ?? value.trim();
}
