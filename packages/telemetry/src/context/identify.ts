import { trace } from "@opentelemetry/api";
import { useLogger } from "evlog/elysia";
import { type RequestIdentity, setRequestIdentity } from "./request-context";

export function identifyRequest(identity: RequestIdentity): void {
	setRequestIdentity(identity);

	const span = trace.getActiveSpan();
	if (span) {
		if (identity.userId) span.setAttribute("user.id", identity.userId);
		if (identity.organizationId)
			span.setAttribute("organization.id", identity.organizationId);
		if (identity.apiKeyId) span.setAttribute("api_key.id", identity.apiKeyId);
		if (identity.authKind) span.setAttribute("auth.kind", identity.authKind);
	}

	try {
		useLogger().set({
			organizationId: identity.organizationId,
			userId: identity.userId,
			apiKeyId: identity.apiKeyId,
			auth: { kind: identity.authKind },
		});
	} catch {}
}
