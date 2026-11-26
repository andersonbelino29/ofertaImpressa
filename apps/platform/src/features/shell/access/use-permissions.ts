"use client";

import { useQuery } from "@tanstack/react-query";
import type { Envelope } from "@/lib/api/api-client";
import { authApi } from "@/lib/api/clients";

export type Me = {
	kind: "user" | "apiKey";
	organizationId: string;
	role?: string;
	permissions: Record<string, string[]>;
	user: {
		id: string;
		name: string;
		email: string;
		image: string | null;
	} | null;
};

export const meQueryKey = ["auth", "me"] as const;

export function fetchMe() {
	return authApi.get<Envelope<Me>>("/v1/me").then((body) => body.data);
}

/** `"store:create"` against the permissions of `/v1/me`. */
export function hasPermission(
	me: { permissions: Readonly<Record<string, readonly string[]>> } | undefined,
	permission: string,
) {
	const [resource = "", action = ""] = permission.split(":");
	return me?.permissions[resource]?.includes(action) ?? false;
}

/**
 * The caller's real permissions (api-auth `/v1/me`). Buttons that write are
 * shown only when `can(...)` is true; the API enforces it anyway.
 */
export function usePermissions() {
	const query = useQuery({
		queryKey: meQueryKey,
		queryFn: fetchMe,
		staleTime: 60_000,
	});
	return {
		me: query.data,
		isLoading: query.isPending,
		can: (permission: string) => hasPermission(query.data, permission),
	};
}
