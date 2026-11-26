import {
	createBetterAuthDocument,
	type OpenApiCapableAuth,
} from "../better-auth/better-auth-document";
import { BETTER_AUTH_TAGS } from "../better-auth/better-auth-tags";
import { createOpenApi } from "./create-openapi";
import type { SecuritySchemeName } from "./security-schemes";
import type { OpenApiTag } from "./types";

export type ApiDocsOptions = {
	title: string;
	version: string;
	description?: string;
	environment?: string;
	publicUrl?: string;
	tags?: OpenApiTag[];
	security?: SecuritySchemeName[];
	betterAuth?: OpenApiCapableAuth;
	path?: string;
	enabled?: boolean;
};

const ALL_SCHEMES: SecuritySchemeName[] = [
	"cookieAuth",
	"bearerAuth",
	"apiKeyAuth",
];

export async function createApiDocs(options: ApiDocsOptions) {
	const auth = options.betterAuth
		? await createBetterAuthDocument(options.betterAuth)
		: undefined;

	return createOpenApi({
		title: options.title,
		version: options.version,
		description: options.description,
		servers: options.publicUrl
			? [{ url: options.publicUrl, description: options.environment }]
			: undefined,
		tags: [
			...(auth ? Object.values(BETTER_AUTH_TAGS) : []),
			...(options.tags ?? []),
		],
		security: options.security ?? ALL_SCHEMES,
		paths: auth?.paths,
		components: auth?.components,
		path: options.path,
		enabled: options.enabled,
	});
}
