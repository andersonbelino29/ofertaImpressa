import {
	context,
	isSpanContextValid,
	propagation,
	ROOT_CONTEXT,
	type Span,
	SpanKind,
	SpanStatusCode,
	trace,
} from "@opentelemetry/api";
import { Elysia } from "elysia";
import { auditRedactPreset, type DrainFn, initLogger } from "evlog";
import {
	type BetterAuthInstance,
	createAuthMiddleware,
} from "evlog/better-auth";
import { evlog } from "evlog/elysia";
import { als, type RequestContext } from "../context/request-context";
import { createTelemetryDrain } from "../logs/drain";
import { createCorrelatedEnrichers } from "../logs/enrichers";
import { recordHttpRequest } from "../metrics/http-metrics";
import { metrics } from "../metrics/metrics";
import { getTraceId, traced } from "../traces/tracer";
import { resolveRequestId } from "./request-id";

export type TelemetryPluginOptions = {
	serviceName?: string;
	otlpEndpoint?: string;
	auth?: BetterAuthInstance;
	authExclude?: string[];
	maskEmail?: boolean;
	quietPaths?: string[];
	redactPaths?: string[];
	drain?: DrainFn;
	silent?: boolean;
};

const tracer = trace.getTracer("http");

const headerGetter = {
	keys: (carrier: Headers) => [...carrier.keys()],
	get: (carrier: Headers, key: string) => carrier.get(key) ?? undefined,
};

type RequestState = { span?: Span; start: number; context: RequestContext };

export function telemetryPlugin(options: TelemetryPluginOptions = {}) {
	const serviceName =
		options.serviceName ?? process.env.OTEL_SERVICE_NAME ?? "platform-api";
	const quietPaths = new Set(options.quietPaths ?? ["/health", "/ready"]);

	const drain =
		options.drain ??
		createTelemetryDrain({
			serviceName,
			otlpEndpoint: options.otlpEndpoint,
		});

	initLogger({
		env: { service: serviceName },
		silent: options.silent ?? process.env.NODE_ENV === "test",
		drain,
		redact: {
			paths: [
				...(auditRedactPreset.paths ?? []),
				"**.password",
				"**.newPassword",
				"**.currentPassword",
				"**.token",
				"**.key",
				"**.x-api-key",
				...(options.redactPaths ?? []),
			],
		},
	});

	const enrich = createCorrelatedEnrichers();

	const identifyUser = options.auth
		? createAuthMiddleware(options.auth, {
				exclude: options.authExclude ?? ["/api/auth/**"],
				maskEmail: options.maskEmail ?? true,
			})
		: null;

	const requests = new WeakMap<Request, RequestState>();

	return new Elysia({ name: "telemetry", seed: serviceName })
		.wrap((fn, request) => {
			const url = new URL(request.url);
			const requestId = resolveRequestId(request.headers.get("x-request-id"));
			try {
				request.headers.set("x-request-id", requestId);
			} catch {}

			const store: RequestContext = { requestId };
			const state: RequestState = { start: performance.now(), context: store };
			requests.set(request, state);

			let active = context.active();
			if (!quietPaths.has(url.pathname)) {
				const parent = propagation.extract(
					ROOT_CONTEXT,
					request.headers,
					headerGetter,
				);
				const span = tracer.startSpan(
					request.method,
					{
						kind: SpanKind.SERVER,
						attributes: {
							"http.request.method": request.method,
							"url.path": url.pathname,
							"url.scheme": url.protocol.replace(":", ""),
							"server.address": url.hostname,
							"user_agent.original":
								request.headers.get("user-agent") ?? undefined,
							"http.request.id": requestId,
						},
					},
					parent,
				);
				const spanContext = span.spanContext();
				if (isSpanContextValid(spanContext)) {
					store.traceId = spanContext.traceId;
					store.spanId = spanContext.spanId;
				}
				state.span = span;
				active = trace.setSpan(parent, span);
			}

			return ((...args: unknown[]) =>
				context.with(active, () =>
					als.run(store, () => (fn as (...a: unknown[]) => unknown)(...args)),
				)) as ReturnType<typeof fn>;
		})
		.use(
			evlog({
				drain,
				enrich,
				exclude: [...quietPaths],
			}),
		)
		.decorate("metrics", metrics)
		.decorate("traced", traced)
		.decorate("traceId", getTraceId)
		.onRequest(function tagResponse({ request, set }) {
			const state = requests.get(request);
			if (!state) return;
			set.headers["x-request-id"] = state.context.requestId;
			if (state.context.traceId)
				set.headers["x-trace-id"] = state.context.traceId;
		})
		.derive(async ({ request, log }) => {
			if (identifyUser && log) {
				await identifyUser(log, request.headers, new URL(request.url).pathname);
			}
			return {};
		})
		.onError(function markSpan({ error, request }) {
			const span = requests.get(request)?.span;
			if (!span) return;
			const err = error instanceof Error ? error : new Error(String(error));
			span.recordException(err);
			span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
		})
		.onAfterResponse(function finishRequest({ request, route, set }) {
			const state = requests.get(request);
			if (!state) return;
			requests.delete(request);

			const status = typeof set.status === "number" ? set.status : 200;
			const httpRoute = route || "unmatched";
			recordHttpRequest(
				{
					"http.request.method": request.method,
					"http.route": httpRoute,
					"http.response.status_code": status,
				},
				performance.now() - state.start,
			);

			const span = state.span;
			if (!span) return;
			span.updateName(`${request.method} ${httpRoute}`);
			span.setAttribute("http.route", httpRoute);
			span.setAttribute("http.response.status_code", status);
			const { organizationId, userId, apiKeyId } = state.context;
			if (organizationId) span.setAttribute("organization.id", organizationId);
			if (userId) span.setAttribute("user.id", userId);
			if (apiKeyId) span.setAttribute("api_key.id", apiKeyId);
			if (status >= 500) span.setStatus({ code: SpanStatusCode.ERROR });
			span.end();
		})
		.as("global");
}
