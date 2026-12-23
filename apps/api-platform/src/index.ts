import "./instrumentation";

const { parseCorsOrigins } = await import("@offer-hub/http");
const { createPlatformApi } = await import("./create-platform-api");
const { ENV } = await import("./env.server");
const { auth, areas, checks, db, geo, storage, textModel } = await import(
	"./services"
);
const { startCampaignScheduler } = await import(
	"./modules/communication/campaign-scheduler"
);

const PORT = 3000;

const app = await createPlatformApi({
	auth,
	areas,
	geo,
	storage,
	ai: textModel,
	checks,
	db,
	ops: {
		email: ENV.ADMIN_EMAIL ?? "",
		password: ENV.ADMIN_PASSWORD ?? "",
		sessionSecret: ENV.ADMIN_SESSION_SECRET || ENV.BETTER_AUTH_SECRET,
	},
	config: {
		serviceName: ENV.OTEL_SERVICE_NAME,
		version: ENV.OTEL_SERVICE_VERSION,
		environment: ENV.NODE_ENV,
		corsOrigin: parseCorsOrigins(ENV.CORS_ORIGIN),
		publicUrl: ENV.PUBLIC_API_URL,
	},
});

app.listen(PORT, () => {
	console.log(
		`api-platform is running on http://localhost:${PORT} (docs: /docs)`,
	);
});

// Due message campaigns are sent by this timer (one tick a minute).
const stopScheduler = startCampaignScheduler({
	communication: areas.communication,
	intervalMs: 60_000,
	logger: {
		info: (message, fields) => console.info(message, fields ?? ""),
		error: (message, fields) => console.error(message, fields ?? ""),
	},
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
	process.on(signal, () => {
		stopScheduler();
		process.exit(0);
	});
}
