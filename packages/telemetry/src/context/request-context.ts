import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestIdentity {
	organizationId?: string;
	userId?: string;
	apiKeyId?: string;
	authKind?: string;
}

export interface RequestContext extends RequestIdentity {
	requestId: string;
	traceId?: string;
	spanId?: string;
}

export const als = new AsyncLocalStorage<RequestContext>();

export function getRequestContext(): RequestContext | undefined {
	return als.getStore();
}

export function getCorrelationId(): string | undefined {
	return als.getStore()?.requestId;
}

export function setRequestTraceId(traceId: string): void {
	const store = als.getStore();
	if (store) store.traceId = traceId;
}

export function getRequestTraceId(): string | undefined {
	return als.getStore()?.traceId;
}

export function setRequestIdentity(identity: RequestIdentity): void {
	const store = als.getStore();
	if (!store) return;
	for (const [key, value] of Object.entries(identity)) {
		if (value !== undefined) store[key as keyof RequestIdentity] = value;
	}
}
