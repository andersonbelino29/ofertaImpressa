import { openapi } from "@elysiajs/openapi";
import { DEFAULT_TAGS } from "@offer-hub/http";
import { z } from "zod";
import { securitySchemes } from "./security-schemes";
import { sharedSchemas } from "./shared-schemas";
import type { OpenApiConfig } from "./types";

export function createOpenApi(config: OpenApiConfig) {
	const path = config.path ?? "/docs";
	const schemes = securitySchemes(config);
	const offered = config.security ?? [];
	const extraComponents = (config.components ?? {}) as {
		schemas?: Record<string, unknown>;
		[key: string]: unknown;
	};

	return openapi({
		enabled: config.enabled ?? true,
		path,
		specPath: `${path}/json`,
		provider: "scalar",
		mapJsonSchema: { zod: z.toJSONSchema },
		// `staticFile: false`: keep routes with a dot (`/v1/stores/export.csv`)
		exclude: { paths: [path, `${path}/json`], staticFile: false },
		documentation: {
			info: {
				title: config.title,
				version: config.version,
				description: config.description,
			},
			servers: config.servers,
			tags: [...Object.values(DEFAULT_TAGS), ...(config.tags ?? [])],
			security: offered.map((name) => ({ [name]: [] })),
			paths: config.paths as never,
			components: {
				...extraComponents,
				securitySchemes: Object.fromEntries(
					offered.map((name) => [name, schemes[name]]),
				),
				schemas: {
					...(extraComponents.schemas ?? {}),
					...sharedSchemas(),
				} as never,
			},
		},
	});
}
