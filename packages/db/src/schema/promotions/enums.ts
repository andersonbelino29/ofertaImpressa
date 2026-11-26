import { pgEnum } from "drizzle-orm/pg-core";

export const promotionSourceEnum = pgEnum("promotion_source", [
	"manual",
	"spreadsheet",
	"erp_report",
	"erp_api",
]);

/** Whether an ERP-imported offer still needs approval before the Totem prints it. */
export const promotionApprovalEnum = pgEnum("promotion_approval", [
	"pending",
	"approved",
]);

/** Closed list of departments printed on the receipt. */
export const promotionCategoryEnum = pgEnum("promotion_category", [
	"acougue",
	"bebidas",
	"hortifruti",
	"padaria",
	"mercearia",
	"limpeza",
	"frios_laticinios",
	"bombonieri",
	"outros",
]);
