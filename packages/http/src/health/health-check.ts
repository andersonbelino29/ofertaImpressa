export type HealthCheck = {
	name: string;
	check(): Promise<void>;
	timeoutMs?: number;
};
