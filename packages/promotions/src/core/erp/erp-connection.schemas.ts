import { isIsoDate } from "@offer-hub/kernel";
import { z } from "zod";
import { DEFAULT_PARTNER_KEY } from "./erp-connection";

export const ERP_MESSAGES = {
	baseUrl: "Informe a URL da API do Sysmo (https://…).",
	username: "Informe o usuário da API.",
	passwordRequired: "Informe a senha da API.",
	partnerKey: "Informe a partner key (até 60 caracteres).",
	storeCode: "Informe o código da empresa no Sysmo (somente números).",
	storeRepeated: "Loja informada mais de uma vez.",
	codeRepeated: "Código de empresa usado em mais de uma loja.",
	storeUnavailable: "Loja não encontrada ou inativa.",
	period: "Informe o período (data inicial e final).",
	periodOrder: "A data final não pode ser anterior à inicial.",
	periodTooLong: "Escolha um período de até 31 dias.",
	notConfigured:
		"Configure a integração com o Sysmo em Configurações › Integrações.",
	disabled:
		"A integração com o Sysmo está desativada. Ative em Configurações › Integrações.",
	noStores:
		"Vincule ao menos uma loja a um código de empresa do Sysmo em Configurações › Integrações.",
	connected: "Conexão com o Sysmo funcionando.",
} as const;

export const MAX_PERIOD_DAYS = 31;

const baseUrlSchema = z
	.string({ error: ERP_MESSAGES.baseUrl })
	.trim()
	.max(300, { message: ERP_MESSAGES.baseUrl })
	.refine((value) => /^https?:\/\/[^\s/]+/i.test(value), {
		message: ERP_MESSAGES.baseUrl,
	})
	.transform((value) => value.replace(/\/+$/, ""));

const credentialsShape = {
	baseUrl: baseUrlSchema,
	username: z
		.string({ error: ERP_MESSAGES.username })
		.trim()
		.min(1, { message: ERP_MESSAGES.username })
		.max(120, { message: ERP_MESSAGES.username }),
	/** Empty keeps the saved password. */
	password: z.string().max(200).optional().default(""),
	partnerKey: z
		.string({ error: ERP_MESSAGES.partnerKey })
		.trim()
		.max(60, { message: ERP_MESSAGES.partnerKey })
		.optional()
		.transform((value) => value || DEFAULT_PARTNER_KEY),
};

export const erpStoreCodeSchema = z
	.object({
		storeId: z.uuid({ error: ERP_MESSAGES.storeUnavailable }),
		code: z
			.string({ error: ERP_MESSAGES.storeCode })
			.trim()
			.regex(/^\d{1,10}$/, { message: ERP_MESSAGES.storeCode }),
	})
	.meta({ id: "ErpStoreCode" });

export const erpConnectionTestSchema = z
	.object(credentialsShape)
	.meta({ id: "ErpConnectionTestInput" });

export const erpConnectionSaveSchema = z
	.object({
		...credentialsShape,
		enabled: z.boolean().default(true),
		storeCodes: z
			.array(erpStoreCodeSchema)
			.max(500)
			.default([])
			.superRefine((rows, ctx) => {
				const stores = new Set<string>();
				const codes = new Set<string>();
				rows.forEach((row, index) => {
					if (stores.has(row.storeId))
						ctx.addIssue({
							code: "custom",
							path: [index, "storeId"],
							message: ERP_MESSAGES.storeRepeated,
						});
					if (codes.has(row.code))
						ctx.addIssue({
							code: "custom",
							path: [index, "code"],
							message: ERP_MESSAGES.codeRepeated,
						});
					stores.add(row.storeId);
					codes.add(row.code);
				});
			}),
	})
	.meta({ id: "ErpConnectionInput" });

const dateSchema = z
	.string({ error: ERP_MESSAGES.period })
	.refine(isIsoDate, { message: ERP_MESSAGES.period });

export const erpImportSchema = z
	.object({ from: dateSchema, to: dateSchema })
	.refine((value) => value.from <= value.to, {
		path: ["to"],
		message: ERP_MESSAGES.periodOrder,
	})
	.meta({ id: "ErpImportInput" });

export type ErpConnectionSaveInput = z.input<typeof erpConnectionSaveSchema>;
export type ErpConnectionTestInput = z.input<typeof erpConnectionTestSchema>;
export type ErpImportInput = z.input<typeof erpImportSchema>;
