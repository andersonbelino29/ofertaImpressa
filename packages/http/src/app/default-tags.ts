export type OpenApiTag = { name: string; description?: string };

export const DEFAULT_TAGS = {
	health: { name: "Health", description: "Liveness and readiness probes" },
} satisfies Record<string, OpenApiTag>;
