import { isRoleName, roles } from "./roles";
import type { Permission } from "./statements";

export type Permissions = Record<string, string[]>;

export function permissionsOf(role: string | null | undefined): Permissions {
	const result: Record<string, Set<string>> = {};
	for (const name of (role ?? "").split(",").map((r) => r.trim())) {
		if (!isRoleName(name)) continue;
		for (const [resource, actions] of Object.entries(
			roles[name].statements as Record<string, readonly string[]>,
		)) {
			result[resource] ??= new Set();
			for (const action of actions) result[resource].add(action);
		}
	}
	return Object.fromEntries(
		Object.entries(result)
			.filter(([, actions]) => actions.size > 0)
			.map(([resource, actions]) => [resource, [...actions]]),
	);
}

export function intersectPermissions(a: Permissions, b: Permissions) {
	const result: Permissions = {};
	for (const [resource, actions] of Object.entries(a)) {
		const allowed = actions.filter((action) => b[resource]?.includes(action));
		if (allowed.length > 0) result[resource] = allowed;
	}
	return result;
}

export function parsePermission(permission: Permission | string) {
	const separator = permission.indexOf(":");
	return {
		resource: permission.slice(0, separator),
		action: permission.slice(separator + 1),
	};
}

export function can(
	ctx: { permissions: Permissions },
	...required: (Permission | string)[]
): boolean {
	return required.every((permission) => {
		const { resource, action } = parsePermission(permission);
		return ctx.permissions[resource]?.includes(action) ?? false;
	});
}
