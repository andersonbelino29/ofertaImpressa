import { identifyRequest } from "@offer-hub/telemetry";
import { intersectPermissions, permissionsOf } from "../access/permissions";
import {
	API_KEY_CONFIG,
	API_KEY_HEADER,
	configIdFromKey,
} from "../api-keys/api-key-config";
import { AuthError } from "../errors/auth-error";
import type { Auth } from "../server/create-auth";
import type { SecondaryStorage } from "../storage/secondary-storage";
import type { AuthContext } from "./auth-context";
import { createMembershipLookup } from "./membership";

type MembershipLookup = ReturnType<typeof createMembershipLookup>;
const lookups = new WeakMap<Auth, MembershipLookup>();

function membershipLookup(auth: Auth): MembershipLookup {
	let lookup = lookups.get(auth);
	if (!lookup) {
		lookup = createMembershipLookup(
			async (organizationId, userId) => {
				const ctx = await auth.$context;
				return ctx.adapter.findOne<{ id: string; role: string }>({
					model: "member",
					where: [
						{ field: "organizationId", value: organizationId },
						{ field: "userId", value: userId },
					],
				});
			},
			auth.options.secondaryStorage as SecondaryStorage | undefined,
		);
		lookups.set(auth, lookup);
	}
	return lookup;
}

/**
 * The single entry point for "who is this request?". Accepts an `x-api-key`
 * header or a Better Auth session (cookie or `Authorization: Bearer`).
 * Throws `AuthError`; on success also tags telemetry (ALS, span, wide event).
 */
export async function resolveAuthContext(
	auth: Auth,
	headers: Headers,
): Promise<AuthContext> {
	const key = headers.get(API_KEY_HEADER);
	const ctx = key
		? await fromApiKey(auth, key)
		: await fromSession(auth, headers);

	identifyRequest({
		organizationId: ctx.organizationId,
		userId: ctx.userId,
		apiKeyId: ctx.apiKeyId,
		authKind: ctx.kind,
	});
	return ctx;
}

async function fromSession(auth: Auth, headers: Headers): Promise<AuthContext> {
	const session = await auth.api.getSession({ headers });
	if (!session) throw new AuthError("unauthenticated");

	const userId = session.user.id;
	identifyRequest({ userId, authKind: "user" });

	const organizationId = session.session.activeOrganizationId;
	if (!organizationId) throw new AuthError("no_active_organization");

	const membership = await membershipLookup(auth)(organizationId, userId);
	if (!membership) throw new AuthError("not_a_member");

	return {
		kind: "user",
		userId,
		organizationId,
		role: membership.role,
		permissions: permissionsOf(membership.role),
	};
}

async function fromApiKey(auth: Auth, key: string): Promise<AuthContext> {
	const configId = configIdFromKey(key);
	if (!configId) throw new AuthError("invalid_api_key");

	const result = await auth.api.verifyApiKey({ body: { key, configId } });
	if (!result.valid || !result.key) {
		if (result.error?.code === "RATE_LIMITED") {
			const tryAgainInMs = (
				result.error as { details?: { tryAgainIn?: number } }
			).details?.tryAgainIn;
			throw new AuthError("rate_limited", {
				retryAfter: tryAgainInMs ? Math.ceil(tryAgainInMs / 1000) : undefined,
			});
		}
		throw new AuthError("invalid_api_key");
	}

	const apiKey = result.key;
	const keyPermissions = apiKey.permissions ?? undefined;

	if (configId === API_KEY_CONFIG.org) {
		return {
			kind: "apiKey",
			apiKeyId: apiKey.id,
			organizationId: apiKey.referenceId,
			permissions: keyPermissions ?? {},
		};
	}

	// User-owned key: acts as its owner inside `metadata.organizationId`,
	// never with more than the owner's current role allows.
	const userId = apiKey.referenceId;
	const organizationId = apiKey.metadata?.organizationId;
	if (typeof organizationId !== "string") {
		throw new AuthError("no_active_organization", {
			message: "API key has no organizationId in its metadata",
		});
	}
	const membership = await membershipLookup(auth)(organizationId, userId);
	if (!membership) throw new AuthError("not_a_member");

	const rolePermissions = permissionsOf(membership.role);
	return {
		kind: "apiKey",
		apiKeyId: apiKey.id,
		userId,
		organizationId,
		role: membership.role,
		permissions: keyPermissions
			? intersectPermissions(rolePermissions, keyPermissions)
			: rolePermissions,
	};
}
