import { apiKey } from "@better-auth/api-key";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Database } from "@offer-hub/db";
import * as schema from "@offer-hub/db/schema/auth";
import { corsOriginList, primaryCorsOrigin } from "@offer-hub/http";
import { betterAuth } from "better-auth";
import { emailOTP, openAPI } from "better-auth/plugins";
import { bearer } from "better-auth/plugins/bearer";
import { organization } from "better-auth/plugins/organization";
import { randomUUIDv7 } from "bun";
import { roles } from "../access/roles";
import { ac } from "../access/statements";
import {
	API_KEY_CONFIG,
	API_KEY_HEADER,
	API_KEY_PREFIX,
} from "../api-keys/api-key-config";
import {
	apiKeyPermissions,
	DEFAULT_API_KEY_PROFILE,
} from "../api-keys/api-key-profiles";
import { createAuditHook } from "../audit/audit-hook";
import { type AuditSink, evlogAuditSink } from "../audit/audit-sink";
import type { AuthConfig } from "../config/auth-config";
import { AUTH_BASE_PATH } from "../config/base-path";
import { AUTH_COOKIE_PREFIX } from "../config/cookie-prefix";
import { invalidateMembership } from "../context/membership";
import type { SecondaryStorage } from "../storage/secondary-storage";
import { uuidGuard } from "./uuid-guard";

export type AuthEmail = {
	kind: "reset_password" | "invitation" | "email_otp";
	to: string;
	subject: string;
	/** Reset / invitation link, or the OTP code when `kind` is `email_otp`. */
	url: string;
};

/** Sends the account e-mails. Without a provider the link is logged (dev). */
export type AuthMailer = (email: AuthEmail) => Promise<void>;

export const logMailer: AuthMailer = async (email) => {
	console.info(`[auth e-mail] ${email.kind} → ${email.to}: ${email.url}`);
};

export type AuthDeps = {
	db: Database;
	secondaryStorage?: SecondaryStorage;
	audit?: AuditSink;
	mailer?: AuthMailer;
};

const MINUTE_MS = 60_000;

export function createAuth(config: AuthConfig, deps: AuthDeps) {
	const storage = deps.secondaryStorage;
	const mailer = deps.mailer ?? logMailer;

	const apiKeyDefaults = {
		apiKeyHeaders: API_KEY_HEADER,
		enableMetadata: true,
		rateLimit: { enabled: true, timeWindow: MINUTE_MS, maxRequests: 600 },
		...(storage
			? { storage: "secondary-storage" as const, fallbackToDatabase: true }
			: { storage: "database" as const }),
	};

	return betterAuth({
		database: drizzleAdapter(deps.db, {
			provider: "pg",
			schema,
			usePlural: true,
		}),
		secondaryStorage: storage,
		trustedOrigins: [
			...corsOriginList(config.CORS_ORIGIN),
			...(config.trustedOrigins ?? []),
		],
		emailAndPassword: {
			enabled: true,
			minPasswordLength: 10,
			// Production requires a verified e-mail; tests run with `silent: true`.
			requireEmailVerification: !(config.silent ?? false),
			sendResetPassword: async ({ user, url }) =>
				mailer({
					kind: "reset_password",
					to: user.email,
					subject: "OfertaHub: redefina sua senha",
					url,
				}),
		},
		secret: config.BETTER_AUTH_SECRET,
		logger: { disabled: config.silent ?? false },
		baseURL: config.BETTER_AUTH_URL,
		basePath: AUTH_BASE_PATH,
		session: {
			cookieCache: { enabled: true, maxAge: 5 * 60 },
			storeSessionInDatabase: true,
		},
		rateLimit: {
			enabled: config.rateLimit ?? true,
			storage: storage ? "secondary-storage" : "memory",
		},
		advanced: {
			database: { generateId: () => randomUUIDv7() },
			cookiePrefix: AUTH_COOKIE_PREFIX,
			defaultCookieAttributes: {
				sameSite: "none",
				secure: true,
				httpOnly: true,
			},
			...(config.AUTH_COOKIE_DOMAIN
				? {
						crossSubDomainCookies: {
							enabled: true,
							domain: config.AUTH_COOKIE_DOMAIN,
						},
					}
				: {}),
		},
		hooks: {
			before: uuidGuard,
			after: createAuditHook(deps.audit ?? evlogAuditSink),
		},
		plugins: [
			bearer(),
			emailOTP({
				otpLength: 6,
				expiresIn: 15 * 60,
				storeOTP: "hashed",
				// Must stay false: when override is true, Better Auth skips the
				// sign-up after-hook that sends the OTP (`sendVerificationOnSignUp`).
				sendVerificationOnSignUp: true,
				overrideDefaultEmailVerification: false,
				async sendVerificationOTP({ email, otp, type }) {
					await mailer({
						kind: "email_otp",
						to: email,
						subject:
							type === "forget-password"
								? "OfertaHub: código para redefinir a senha"
								: "OfertaHub: código de ativação",
						url: otp,
					});
				},
			}),
			organization({
				ac,
				roles,
				creatorRole: "owner",
				sendInvitationEmail: async (data) =>
					mailer({
						kind: "invitation",
						to: data.email,
						subject: `OfertaHub: convite para ${data.organization.name}`,
						url: `${primaryCorsOrigin(config.CORS_ORIGIN).replace(/\/$/, "")}/accept-invitation/${data.id}`,
					}),
				organizationHooks: {
					afterRemoveMember: async ({ member }) =>
						invalidateMembership(storage, member.organizationId, member.userId),
					afterUpdateMemberRole: async ({ member }) =>
						invalidateMembership(storage, member.organizationId, member.userId),
					afterAddMember: async ({ member }) =>
						invalidateMembership(storage, member.organizationId, member.userId),
				},
			}),
			apiKey([
				{
					...apiKeyDefaults,
					configId: API_KEY_CONFIG.user,
					references: "user",
					defaultPrefix: API_KEY_PREFIX.user,
				},
				{
					...apiKeyDefaults,
					configId: API_KEY_CONFIG.org,
					references: "organization",
					defaultPrefix: API_KEY_PREFIX.organization,
					permissions: {
						defaultPermissions: apiKeyPermissions(DEFAULT_API_KEY_PROFILE),
					},
				},
			]),
			openAPI({ disableDefaultReference: true }),
		],
	});
}

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"];
