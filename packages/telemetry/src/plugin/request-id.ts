import { randomUUID } from "node:crypto";

const VALID_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

export function resolveRequestId(header: string | null | undefined): string {
	return header && VALID_REQUEST_ID.test(header) ? header : randomUUID();
}
