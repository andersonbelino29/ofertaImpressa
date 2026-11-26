import { describe, expect, it } from "vitest";
import {
	filterMembers,
	formatDate,
	initials,
	inviteSchema,
	type Member,
	memberActions,
	memberErrorKey,
	pendingInvitations,
	roleBadgeVariant,
	roleLabel,
	sortMembers,
} from "./members";

const member = (id: string, role: string, name: string): Member => ({
	id,
	role,
	createdAt: "2026-01-01T00:00:00.000Z",
	user: { id: `u-${id}`, name, email: `${id}@x.com` },
});

describe("members model", () => {
	it("labels and badges roles", () => {
		expect(roleLabel("owner")).toBe("Proprietário");
		expect(roleLabel("admin")).toBe("Administrador");
		expect(roleLabel("member")).toBe("Operador");
		expect(roleLabel("custom")).toBe("custom");
		expect(roleBadgeVariant("owner")).toBe("default");
		expect(roleBadgeVariant("admin")).toBe("secondary");
		expect(roleBadgeVariant("member")).toBe("outline");
	});

	it("sorts owners, admins, then operators by name", () => {
		const sorted = sortMembers([
			member("3", "member", "Bia"),
			member("2", "admin", "Zé"),
			member("4", "member", "Ana"),
			member("1", "owner", "Carla"),
		]);
		expect(sorted.map((m) => m.user.name)).toEqual([
			"Carla",
			"Zé",
			"Ana",
			"Bia",
		]);
	});

	it("keeps only pending invitations not expired", () => {
		const now = new Date("2026-05-01T00:00:00Z");
		const result = pendingInvitations(
			[
				{
					id: "a",
					email: "a",
					role: "member",
					status: "pending",
					expiresAt: "2026-05-02T00:00:00Z",
				},
				{
					id: "b",
					email: "b",
					role: "member",
					status: "pending",
					expiresAt: "2026-04-30T00:00:00Z",
				},
				{
					id: "c",
					email: "c",
					role: "member",
					status: "accepted",
					expiresAt: "2026-05-02T00:00:00Z",
				},
			],
			now,
		);
		expect(result.map((i) => i.id)).toEqual(["a"]);
		expect(pendingInvitations([]).length).toBe(0);
	});

	it("never lets you change or remove yourself, nor an owner unless you are one", () => {
		const viewer = {
			userId: "u-1",
			role: "admin",
			canUpdate: true,
			canDelete: true,
		};
		expect(memberActions(member("1", "admin", "Me"), viewer)).toEqual({
			self: true,
			changeRole: false,
			remove: false,
		});
		expect(memberActions(member("2", "owner", "Boss"), viewer)).toMatchObject({
			changeRole: false,
			remove: false,
		});
		expect(
			memberActions(member("2", "owner", "Boss"), { ...viewer, role: "owner" }),
		).toMatchObject({ changeRole: true, remove: true });
		expect(
			memberActions(member("3", "member", "Op"), {
				...viewer,
				canDelete: false,
			}),
		).toMatchObject({ changeRole: true, remove: false });
	});

	it("makes initials", () => {
		expect(initials("Ana Maria Souza")).toBe("AS");
		expect(initials("ana")).toBe("A");
		expect(initials("  ")).toBe("?");
	});

	it("validates the invite and lowercases the e-mail", () => {
		const schema = inviteSchema((key) => key);
		expect(schema.parse({ email: " Ana@X.com ", role: "admin" })).toEqual({
			email: "ana@x.com",
			role: "admin",
		});
		const result = schema.safeParse({ email: "x", role: "member" });
		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.message).toBe("emailInvalid");
	});

	it("maps Better Auth codes to messages", () => {
		expect(
			memberErrorKey("USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION"),
		).toBe("alreadyMember");
		expect(memberErrorKey("USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION")).toBe(
			"alreadyInvited",
		);
		expect(
			memberErrorKey("YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER"),
		).toBe("lastOwner");
		expect(
			memberErrorKey("YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER"),
		).toBe("lastOwner");
		for (const code of [
			"YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION",
			"YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE",
			"YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER",
			"YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER",
			"YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION",
		])
			expect(memberErrorKey(code)).toBe("forbidden");
		expect(memberErrorKey("")).toBe("generic");
	});
});

describe("formatDate and filterMembers", () => {
	it("formats in Brasília time", () => {
		expect(formatDate("2026-11-10T02:00:00.000Z")).toBe("09/11/2026");
	});

	it("filters by name or e-mail, ignoring case", () => {
		const all = [
			member("1", "owner", "Carla Dias"),
			member("2", "member", "Bruno"),
		];
		expect(filterMembers(all, "carla").map((m) => m.id)).toEqual(["1"]);
		expect(filterMembers(all, "2@X").map((m) => m.id)).toEqual(["2"]);
		expect(filterMembers(all, " ").length).toBe(2);
	});
});
