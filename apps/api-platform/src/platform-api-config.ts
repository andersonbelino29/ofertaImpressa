export type PlatformApiConfig = {
	serviceName: string;
	version: string;
	environment: string;
	/** One origin or several (platform admin + Totem web). */
	corsOrigin: string | string[];
	publicUrl: string;
};
