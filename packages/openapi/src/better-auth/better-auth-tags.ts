export type BetterAuthTag = { name: string; description: string };

export const BETTER_AUTH_TAGS = {
	authentication: {
		name: "Authentication",
		description:
			"Sign up, sign in and sign out. Responses set the session cookie and a `set-auth-token` header (use it as `Authorization: Bearer`).",
	},
	sessions: {
		name: "Sessions",
		description: "Read, list and revoke sessions.",
	},
	password: {
		name: "Password",
		description: "Change, verify and reset passwords.",
	},
	account: {
		name: "Account",
		description: "Profile, email, linked accounts and account deletion.",
	},
	organizations: {
		name: "Organizations",
		description: "Create organizations and choose the active one.",
	},
	members: {
		name: "Members",
		description: "Members, roles and permission checks.",
	},
	invitations: {
		name: "Invitations",
		description: "Invite users and answer invitations.",
	},
	apiKeys: {
		name: "API Keys",
		description:
			"User (`usr_`) and organization (`org_`) API keys, sent as `x-api-key`.",
	},
	status: { name: "Status", description: "Health of the auth handler." },
} satisfies Record<string, BetterAuthTag>;

const T = BETTER_AUTH_TAGS;

const RULES: [RegExp, BetterAuthTag][] = [
	[/^\/api-key\//, T.apiKeys],
	[/^\/organization\/.*invitation/, T.invitations],
	[
		/^\/organization\/(.*member|leave|has-permission|get-active-member-role)/,
		T.members,
	],
	[/^\/organization\//, T.organizations],
	[
		/^\/(sign-in|sign-up|sign-out|callback|verify-email|send-verification-email)/,
		T.authentication,
	],
	[/session/, T.sessions],
	[/password/, T.password],
	[/^\/(ok|error)$/, T.status],
];

export function tagForAuthPath(path: string): BetterAuthTag {
	return RULES.find(([pattern]) => pattern.test(path))?.[1] ?? T.account;
}
