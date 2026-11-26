/**
 * Better Auth client calls answer `{ data, error }` instead of throwing.
 * `unwrap` turns that into a thrown `AuthActionError` (stable `code`) so the
 * calls fit TanStack Query mutations.
 */
export class AuthActionError extends Error {
	override readonly name = "AuthActionError";
	readonly code: string;
	readonly status: number;

	constructor(error: { code?: string; message?: string; status?: number }) {
		super(error.message || error.code || "auth_error");
		this.code = error.code ?? "";
		this.status = error.status ?? 0;
	}
}

type AuthResult<T> = {
	data: T | null;
	error: { code?: string; message?: string; status?: number } | null;
};

export async function unwrap<T>(call: Promise<AuthResult<T>>): Promise<T> {
	const { data, error } = await call;
	if (error) throw new AuthActionError(error);
	return data as T;
}

export function authActionCode(error: unknown) {
	return error instanceof AuthActionError ? error.code : "";
}
