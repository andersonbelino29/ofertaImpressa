import { describe, expect, it } from "bun:test";
import { apiKeyPermissions } from "../api-keys/api-key-profiles";
import { can, permissionsOf } from "./permissions";

const MANAGE = [
	"company:create",
	"company:delete",
	"store:create",
	"store:update",
	"store:delete",
	"kiosk:create",
	"kiosk:update",
	"kiosk:delete",
	"promotion:delete",
	"contact:delete",
	"messaging:send",
	"messaging:manage",
	"billing:update",
	"integration:read",
	"integration:update",
] as const;

const READ = [
	"company:read",
	"store:read",
	"kiosk:read",
	"promotion:read",
	"contact:read",
	"messaging:read",
	"report:read",
	"storeFlow:read",
	"billing:read",
] as const;

describe("permissions per role", () => {
	it.each(["owner", "admin"])("%s reads and manages every area", (role) => {
		const ctx = { permissions: permissionsOf(role) };
		expect(can(ctx, ...READ, ...MANAGE)).toBe(true);
	});

	it("member reads everything, keeps offers, contacts and the daily flow", () => {
		const ctx = { permissions: permissionsOf("member") };
		expect(can(ctx, ...READ)).toBe(true);
		expect(
			can(
				ctx,
				"promotion:create",
				"promotion:update",
				"contact:create",
				"contact:update",
				"storeFlow:update",
			),
		).toBe(true);
		for (const permission of MANAGE) expect(can(ctx, permission)).toBe(false);
	});

	it("readonly API keys only read; standard keys also write", () => {
		const readonly = { permissions: apiKeyPermissions("readonly") };
		expect(can(readonly, "store:read", "promotion:read")).toBe(true);
		expect(can(readonly, "store:create")).toBe(false);
		const standard = { permissions: apiKeyPermissions("standard") };
		expect(can(standard, "store:create", "promotion:create")).toBe(true);
		expect(can(standard, "apiKey:create")).toBe(false);
		expect(can(standard, "integration:read")).toBe(false);
	});
});
