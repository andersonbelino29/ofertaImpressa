export const OPS_TOKEN_STORAGE_KEY = "ofertahub-ops-token";

export function readOpsToken(): string | null {
	if (typeof sessionStorage === "undefined") return null;
	return sessionStorage.getItem(OPS_TOKEN_STORAGE_KEY);
}

export function writeOpsToken(token: string): void {
	sessionStorage.setItem(OPS_TOKEN_STORAGE_KEY, token);
}

export function clearOpsToken(): void {
	sessionStorage.removeItem(OPS_TOKEN_STORAGE_KEY);
}
