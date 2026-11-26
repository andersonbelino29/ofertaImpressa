export type AuthConfig = {
	BETTER_AUTH_URL: string;
	BETTER_AUTH_SECRET: string;
	CORS_ORIGIN: string;
	/**
	 * Parent domain for session cookies (e.g. `.ofertaimpressa.com.br`).
	 * Required when the admin UI and api-auth live on different subdomains
	 * so the browser shares the session cookie across them.
	 */
	AUTH_COOKIE_DOMAIN?: string;
	trustedOrigins?: readonly string[];
	rateLimit?: boolean;
	silent?: boolean;
};
