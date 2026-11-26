import type { OpenApiTag } from "@offer-hub/http";
import type { SecuritySchemeName } from "./security-schemes";

export type { OpenApiTag };

export type OpenApiConfig = {
	title: string;
	version: string;
	description?: string;
	servers?: { url: string; description?: string }[];
	tags?: OpenApiTag[];
	security?: SecuritySchemeName[];
	paths?: Record<string, unknown>;
	components?: Record<string, unknown>;
	cookieName?: string;
	apiKeyHeader?: string;
	path?: string;
	enabled?: boolean;
};

export type { SecurityRequirement } from "@offer-hub/auth";
