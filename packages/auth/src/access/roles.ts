import {
	adminAc,
	memberAc,
	ownerAc,
} from "better-auth/plugins/organization/access";
import { ac } from "./statements";

const crud = ["create", "read", "update", "delete"] as const;

/** Everything of the business areas: owners and admins manage the account. */
const business = {
	apiKey: [...crud],
	company: [...crud],
	store: [...crud],
	kiosk: [...crud],
	promotion: [...crud],
	contact: [...crud],
	messaging: ["read", "send", "manage"],
	report: ["read"],
	storeFlow: ["read", "update"],
	billing: ["read", "update"],
	integration: ["read", "update"],
} as const;

export const roles = {
	owner: ac.newRole({
		...ownerAc.statements,
		member: [...ownerAc.statements.member, "read"],
		...business,
	}),
	admin: ac.newRole({
		...adminAc.statements,
		member: [...adminAc.statements.member, "read"],
		...business,
	}),
	/**
	 * Store operator: sees everything, publishes and edits offers, keeps the
	 * daily flow and the contacts up to date. No deletes, no settings.
	 */
	member: ac.newRole({
		...memberAc.statements,
		member: ["read"],
		apiKey: [],
		company: ["read"],
		store: ["read"],
		kiosk: ["read"],
		promotion: ["create", "read", "update"],
		contact: ["create", "read", "update"],
		messaging: ["read"],
		report: ["read"],
		storeFlow: ["read", "update"],
		billing: ["read"],
		integration: [],
	}),
};

export type RoleName = keyof typeof roles;

export function isRoleName(role: string): role is RoleName {
	return Object.hasOwn(roles, role);
}
