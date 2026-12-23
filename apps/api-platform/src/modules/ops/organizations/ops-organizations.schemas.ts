import { SUBSCRIPTION_PLANS, SUBSCRIPTION_STATUSES } from "@offer-hub/billing";
import { z } from "zod";
import type { OpsOrganizationRow } from "./ops-organizations.repository";

export const opsLoginSchema = z
	.object({
		email: z.email(),
		password: z.string().min(1),
	})
	.meta({ id: "OpsLogin" });

export const opsSessionSchema = z
	.object({
		token: z.string(),
		email: z.string(),
		expiresAt: z.iso.datetime(),
	})
	.meta({ id: "OpsSession" });

export const opsOrganizationSchema = z
	.object({
		id: z.uuid(),
		name: z.string(),
		slug: z.string(),
		createdAt: z.iso.datetime(),
		ownerEmail: z.string().nullable(),
		ownerName: z.string().nullable(),
		plan: z.enum(SUBSCRIPTION_PLANS).nullable(),
		status: z.enum(SUBSCRIPTION_STATUSES).nullable(),
		trialEndsAt: z.iso.datetime().nullable(),
		subscriptionUpdatedAt: z.iso.datetime().nullable(),
	})
	.meta({ id: "OpsOrganization" });

export const opsOrganizationParamsSchema = z.object({ id: z.uuid() });

export const opsSubscriptionPatchSchema = z
	.object({
		plan: z.enum(SUBSCRIPTION_PLANS).optional(),
		status: z.enum(SUBSCRIPTION_STATUSES).optional(),
		trialEndsAt: z.iso.datetime().nullable().optional(),
	})
	.refine(
		(body) =>
			body.plan !== undefined ||
			body.status !== undefined ||
			body.trialEndsAt !== undefined,
		{ message: "Informe plan, status ou trialEndsAt." },
	)
	.meta({ id: "OpsSubscriptionPatch" });

export const opsExtendTrialSchema = z
	.object({
		days: z.number().int().min(1).max(3650),
	})
	.meta({ id: "OpsExtendTrial" });

export function toOpsOrganizationResponse(row: OpsOrganizationRow) {
	return {
		id: row.id,
		name: row.name,
		slug: row.slug,
		createdAt: row.createdAt.toISOString(),
		ownerEmail: row.ownerEmail,
		ownerName: row.ownerName,
		plan: row.plan,
		status: row.status,
		trialEndsAt: row.trialEndsAt ? row.trialEndsAt.toISOString() : null,
		subscriptionUpdatedAt: row.subscriptionUpdatedAt
			? row.subscriptionUpdatedAt.toISOString()
			: null,
	};
}
