"use client";

import type { Permission } from "@/config/access";
import { usePermissions } from "./use-permissions";

/** Menu and actions filtered by the caller's real permissions (`/v1/me`). */
export function useAccess() {
	const { me, can } = usePermissions();
	return {
		role: me?.role ?? "member",
		can: (permission: Permission) => can(permission),
	};
}
