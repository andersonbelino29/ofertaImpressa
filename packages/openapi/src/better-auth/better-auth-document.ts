import { AUTH_BASE_PATH } from "@offer-hub/auth";
import { tagForAuthPath } from "./better-auth-tags";

export type OpenApiCapableAuth = {
	api: {
		generateOpenAPISchema(): Promise<{
			paths: Record<string, unknown>;
			components?: unknown;
		}>;
	};
};

export type BetterAuthDocumentOptions = {
	prefix?: string;
};

export async function createBetterAuthDocument(
	auth: OpenApiCapableAuth,
	options: BetterAuthDocumentOptions = {},
) {
	const prefix = options.prefix ?? AUTH_BASE_PATH;
	const generated = await auth.api.generateOpenAPISchema();

	const paths: Record<string, Record<string, unknown>> = {};
	for (const [path, operations] of Object.entries(generated.paths)) {
		const tag = tagForAuthPath(path).name;
		const retagged: Record<string, unknown> = {};
		for (const [method, operation] of Object.entries(
			operations as Record<string, Record<string, unknown>>,
		)) {
			retagged[method] = { ...operation, tags: [tag] };
		}
		paths[`${prefix}${path}`] = retagged;
	}

	return {
		paths,
		components: generated.components as Record<string, unknown>,
	};
}
