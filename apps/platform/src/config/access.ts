/**
 * Permissions the screens ask for, as `resource:action`. The real list for the
 * signed-in user comes from api-auth `/v1/me` (see `usePermissions`); this file
 * only names them so menus and buttons are typed.
 */
export const permissions = [
	"report:read",
	"storeFlow:read",
	"storeFlow:update",
	"promotion:read",
	"promotion:create",
	"promotion:update",
	"promotion:delete",
	"kiosk:read",
	"kiosk:create",
	"kiosk:update",
	"kiosk:delete",
	"contact:read",
	"contact:create",
	"contact:update",
	"contact:delete",
	"messaging:read",
	"messaging:send",
	"messaging:manage",
	"store:read",
	"store:create",
	"store:update",
	"store:delete",
	"company:read",
	"company:create",
	"company:update",
	"company:delete",
	"billing:read",
	"integration:read",
	"integration:update",
	"member:read",
	"member:update",
	"member:delete",
	"invitation:create",
	"invitation:cancel",
	"apiKey:read",
	"apiKey:create",
	"apiKey:delete",
] as const;

export type Permission = (typeof permissions)[number];

export const roleLabels: Record<string, string> = {
	owner: "Proprietário",
	admin: "Administrador",
	member: "Operador",
};
