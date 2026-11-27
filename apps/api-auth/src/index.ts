import "./instrumentation";

const { parseCorsOrigins } = await import("@offer-hub/http");
const { createAuthApi } = await import("./create-auth-api");
const { ENV } = await import("./env.server");
const { auth, checks, db } = await import("./services");

const PORT = 3002;

const app = await createAuthApi({
	auth,
	db,
	checks,
	config: {
		serviceName: ENV.OTEL_SERVICE_NAME,
		version: ENV.OTEL_SERVICE_VERSION,
		environment: ENV.NODE_ENV,
		corsOrigin: parseCorsOrigins(ENV.CORS_ORIGIN),
		publicUrl: ENV.BETTER_AUTH_URL,
	},
});

app.listen(PORT, () => {
	console.log(`api-auth is running on http://localhost:${PORT} (docs: /docs)`);
});
