import "./instrumentation";

const { promotions } = await import("./services");
const { startSysmoSync } = await import("./jobs/sysmo-sync");

console.info("worker is running (sysmo sync every 30 minutes)");

const stop = startSysmoSync({
	listReady: () => promotions.sync.listReady(),
	syncOrganization: (organizationId) =>
		promotions.sync.syncOrganization(organizationId),
	logger: {
		info: (message, fields) => console.info(message, fields ?? ""),
		error: (message, fields) => console.error(message, fields ?? ""),
	},
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
	process.on(signal, () => {
		stop();
		process.exit(0);
	});
}
