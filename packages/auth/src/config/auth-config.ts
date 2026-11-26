export type AuthConfig = {
	BETTER_AUTH_URL: string;
	BETTER_AUTH_SECRET: string;
	CORS_ORIGIN: string;
	trustedOrigins?: readonly string[];
	rateLimit?: boolean;
	silent?: boolean;
};
