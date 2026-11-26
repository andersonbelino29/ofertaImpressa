import type { Permissions } from "../access/permissions";

export type AuthKind = "user" | "apiKey";

/** Who is calling, on behalf of which organization, with which permissions. */
export interface AuthContext {
	kind: AuthKind;
	userId?: string;
	apiKeyId?: string;
	organizationId: string;
	role?: string;
	permissions: Permissions;
}
