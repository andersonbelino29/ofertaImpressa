/** What a Better Auth client call returns on failure. */
export type AuthClientError = {
	code?: string;
	message?: string;
	status?: number;
} | null;

export type AuthErrorKey =
	| "invalidCredentials"
	| "emailTaken"
	| "passwordTooShort"
	| "passwordTooLong"
	| "invalidPassword"
	| "invalidToken"
	| "rateLimited"
	| "resetDisabled"
	| "generic";

const BY_CODE: Record<string, AuthErrorKey> = {
	INVALID_EMAIL_OR_PASSWORD: "invalidCredentials",
	INVALID_EMAIL: "invalidCredentials",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "invalidCredentials",
	USER_ALREADY_EXISTS: "emailTaken",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "emailTaken",
	PASSWORD_TOO_SHORT: "passwordTooShort",
	PASSWORD_TOO_LONG: "passwordTooLong",
	INVALID_PASSWORD: "invalidPassword",
	INVALID_TOKEN: "invalidToken",
	RESET_PASSWORD_DISABLED: "resetDisabled",
};

/** Key of `Auth.errors` for a Better Auth error (codes are stable, messages are English). */
export function authErrorKey(error: AuthClientError): AuthErrorKey {
	if (!error) return "generic";
	if (error.status === 429) return "rateLimited";
	return BY_CODE[error.code ?? ""] ?? "generic";
}
