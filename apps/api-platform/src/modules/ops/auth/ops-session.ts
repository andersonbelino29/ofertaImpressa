import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const SEP = "|";

export type OpsCredentials = {
	email: string;
	password: string;
	sessionSecret: string;
};

export type OpsSession = {
	email: string;
	expiresAt: number;
};

function normalizeEmail(email: string) {
	return email.trim().toLowerCase();
}

function sign(payload: string, secret: string) {
	return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Constant-time compare of UTF-8 strings (pads to the longer length). */
export function safeEqual(a: string, b: string): boolean {
	const left = Buffer.from(a);
	const right = Buffer.from(b);
	if (left.length !== right.length) {
		const pad = Buffer.alloc(Math.max(left.length, right.length));
		timingSafeEqual(left.length >= right.length ? left : pad, pad);
		return false;
	}
	return timingSafeEqual(left, right);
}

export function verifyOpsLogin(
	credentials: OpsCredentials,
	email: string,
	password: string,
): boolean {
	if (!credentials.email || !credentials.password) return false;
	return (
		safeEqual(normalizeEmail(email), normalizeEmail(credentials.email)) &&
		safeEqual(password, credentials.password)
	);
}

export function issueOpsToken(
	credentials: OpsCredentials,
	email: string,
	now = Date.now(),
): string {
	const expiresAt = now + TOKEN_TTL_MS;
	const body = `${normalizeEmail(email)}${SEP}${expiresAt}`;
	return `${body}${SEP}${sign(body, credentials.sessionSecret)}`;
}

export function readOpsToken(
	credentials: OpsCredentials,
	token: string | undefined,
	now = Date.now(),
): OpsSession | null {
	if (!token) return null;
	const parts = token.split(SEP);
	if (parts.length !== 3) return null;
	const [email, expiresRaw, signature] = parts;
	if (!email || !expiresRaw || !signature) return null;
	const body = `${email}${SEP}${expiresRaw}`;
	const expected = sign(body, credentials.sessionSecret);
	if (!safeEqual(signature, expected)) return null;
	const expiresAt = Number(expiresRaw);
	if (!Number.isFinite(expiresAt) || now >= expiresAt) return null;
	if (!safeEqual(email, normalizeEmail(credentials.email))) return null;
	return { email, expiresAt };
}

export function bearerToken(
	authorization: string | undefined,
): string | undefined {
	if (!authorization) return undefined;
	const [scheme, value] = authorization.split(/\s+/, 2);
	if (!scheme || !value) return undefined;
	return scheme.toLowerCase() === "bearer" ? value : undefined;
}
