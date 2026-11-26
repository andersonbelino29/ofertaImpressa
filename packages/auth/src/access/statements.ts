import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/organization/access";

const crud = ["create", "read", "update", "delete"] as const;

export const statement = {
	...defaultStatements,
	member: [...defaultStatements.member, "read"],
	apiKey: [...crud],
	// store-network: empresas e lojas. Delete only works while nothing references
	// the record (see the services); otherwise it is inactivated.
	company: [...crud],
	store: [...crud],
	// kiosks: Totens, layout, pareamento do equipamento
	kiosk: [...crud],
	// promotions: ofertas publicadas por loja
	promotion: [...crud],
	// crm: contatos e listas
	contact: [...crud],
	// communication: boas-vindas, campanhas e conversas
	messaging: ["read", "send", "manage"],
	// analytics: dashboard (read) and the store's daily flow
	report: ["read"],
	storeFlow: ["read", "update"],
	// billing: plano e situação da conta
	billing: ["read", "update"],
	// integrations: ERP (Sysmo) connection and its credentials
	integration: ["read", "update"],
} as const;

export const ac = createAccessControl(statement);

export type Resource = keyof typeof statement;
export type Permission = {
	[R in Resource]: `${R}:${(typeof statement)[R][number]}`;
}[Resource];
