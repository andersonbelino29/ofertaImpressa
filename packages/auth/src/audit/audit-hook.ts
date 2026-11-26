import {
	createAuthMiddleware,
	getSessionFromCtx,
	isAPIError,
} from "better-auth/api";
import type { AuditSink } from "./audit-sink";
import { AUDITED, type HookContext } from "./audited-endpoints";

const str = (value: unknown) => (typeof value === "string" ? value : undefined);

async function actorOf(ctx: HookContext, returned: Record<string, unknown>) {
	const known =
		ctx.context.session?.user.id ??
		ctx.context.newSession?.user.id ??
		str((returned.user as Record<string, unknown> | undefined)?.id);
	const userId =
		known ?? (await getSessionFromCtx(ctx).catch(() => null))?.user.id;
	return { type: "user" as const, id: userId ?? "anonymous" };
}

export function createAuditHook(sink: AuditSink) {
	return createAuthMiddleware(async (ctx) => {
		const endpoint = AUDITED[ctx.path];
		if (!endpoint) return;

		const returned = ctx.context.returned;
		const failed = isAPIError(returned);
		const data = (
			!failed && returned && typeof returned === "object" ? returned : {}
		) as Record<string, unknown>;

		const status = failed ? returned.statusCode : 200;
		sink({
			action: endpoint.action,
			actor: await actorOf(ctx, data),
			target: endpoint.target?.(ctx, data),
			outcome: !failed ? "success" : status === 403 ? "denied" : "failure",
			reason: failed ? returned.message : undefined,
		});
	});
}
