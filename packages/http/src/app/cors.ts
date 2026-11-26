import { cors } from "@elysiajs/cors";

export const DEFAULT_ALLOWED_HEADERS = [
	"Content-Type",
	"Authorization",
	"x-api-key",
	"x-request-id",
	"traceparent",
	"tracestate",
];

export const EXPOSED_HEADERS = [
	"x-request-id",
	"x-trace-id",
	"retry-after",
	"set-auth-token",
];

export type CorsOptions = {
	origin: string | string[];
	allowedHeaders?: string[];
};

export function corsPlugin(options?: CorsOptions) {
	return cors({
		origin: options?.origin ?? false,
		methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
		allowedHeaders: options?.allowedHeaders ?? DEFAULT_ALLOWED_HEADERS,
		exposeHeaders: EXPOSED_HEADERS,
		credentials: true,
	});
}
