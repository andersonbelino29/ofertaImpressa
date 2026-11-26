import type { ErpConnectionView, ErpImportResult } from "@offer-hub/promotions";
import { z } from "zod";
import { importedItemSchema, toImportedItem } from "../imports/imports.schemas";

export const erpConnectionSchema = z
	.object({
		provider: z.literal("sysmo"),
		baseUrl: z
			.string()
			.describe("`…/sysmo-integrador-api/api/integradorService`"),
		username: z.string(),
		partnerKey: z.string().describe("Sent as `partner_key`"),
		enabled: z.boolean(),
		hasPassword: z
			.boolean()
			.describe("A password is saved (it is never returned)"),
		storeCodes: z.array(
			z.object({
				storeId: z.string(),
				code: z.string().describe("Sysmo company (`empresa`) code"),
			}),
		),
		updatedAt: z.string(),
	})
	.meta({ id: "ErpConnection" });

export const erpConnectionResponseSchema = erpConnectionSchema
	.nullable()
	.describe("`null` while the organization has no connection");

export const erpTestResultSchema = z
	.object({ message: z.string() })
	.meta({ id: "ErpConnectionTestResult" });

export const erpImportResultSchema = z
	.object({
		promotions: z.array(
			z.object({
				externalCode: z.string().describe("Sysmo promotion code"),
				name: z.string(),
				startsOn: z.string(),
				endsOn: z.string(),
				storeIds: z
					.array(z.string())
					.describe("Linked stores with these prices"),
				items: z.array(importedItemSchema),
			}),
		),
		warning: z
			.string()
			.nullable()
			.describe("Products the ERP did not describe (their code is used)"),
		products: z.object({
			total: z.number().int(),
			cached: z.number().int(),
			read: z.number().int(),
			missing: z.number().int(),
		}),
	})
	.meta({ id: "ErpImportResult" });

export const toErpConnection = (view: ErpConnectionView) => ({
	provider: view.provider,
	baseUrl: view.baseUrl,
	username: view.username,
	partnerKey: view.partnerKey,
	enabled: view.enabled,
	hasPassword: view.hasPassword,
	storeCodes: view.storeCodes.map((s) => ({
		storeId: s.storeId,
		code: s.code,
	})),
	updatedAt: view.updatedAt.toISOString(),
});

export const toErpImportResult = (result: ErpImportResult) => ({
	promotions: result.promotions.map((p) => ({
		externalCode: p.externalCode,
		name: p.name,
		startsOn: p.startsOn,
		endsOn: p.endsOn,
		storeIds: [...p.storeIds],
		items: p.items.map(toImportedItem),
	})),
	warning: result.warning,
	products: { ...result.products },
});
