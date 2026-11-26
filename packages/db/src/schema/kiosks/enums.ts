import { pgEnum } from "drizzle-orm/pg-core";

export const kioskStatusEnum = pgEnum("kiosk_status", [
	"pending_activation",
	"active",
	"inactive",
]);

export const kioskOrientationEnum = pgEnum("kiosk_orientation", [
	"vertical",
	"horizontal",
]);

export const kioskLicensePlanEnum = pgEnum("kiosk_license_plan", [
	"monthly",
	"annual",
]);

export const kioskPaymentMethodEnum = pgEnum("kiosk_payment_method", [
	"pix",
	"credit_card",
	"debit_card",
]);

export const kioskLayoutStyleEnum = pgEnum("kiosk_layout_style", [
	"classic",
	"minimal",
	"contrast",
]);

export const journeyOriginEnum = pgEnum("journey_origin", [
	"station",
	"simulation",
]);

/** SIM / NÃO / JÁ SOU CADASTRADO */
export const journeyChoiceEnum = pgEnum("journey_choice", [
	"yes",
	"no",
	"registered",
]);

export const journeyPrintStatusEnum = pgEnum("journey_print_status", [
	"submitted",
	"failed",
	"unknown",
]);
