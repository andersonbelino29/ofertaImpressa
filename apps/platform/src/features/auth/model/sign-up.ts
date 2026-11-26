import { z } from "zod";
import { digitsOnly, formatPhone } from "@/lib/br";
import { PASSWORD_MIN_LENGTH, passwordMeetsAllRules } from "./password";

export type SignUpValues = {
	fullName: string;
	marketName: string;
	email: string;
	whatsapp: string;
	password: string;
	confirmPassword: string;
	consent: boolean;
};

export const SIGN_UP_DEFAULTS: SignUpValues = {
	fullName: "",
	marketName: "",
	email: "",
	whatsapp: "",
	password: "",
	confirmPassword: "",
	consent: false,
};

/** `(48) 9999-9999` / `(48) 99999-9999` while typing, at most 11 digits. */
export function maskWhatsapp(value: string) {
	return formatPhone(value);
}

export function whatsappDigits(value: string) {
	return digitsOnly(value).slice(0, 11);
}

export function normalizeEmail(value: string) {
	return value.trim().toLowerCase();
}

type Translate = (
	key: string,
	values?: Record<string, string | number>,
) => string;

/** MVP rules: name ≥ 5, market ≥ 2, e-mail, WhatsApp ≥ 10 digits, consent. */
export function signUpSchema(t: Translate) {
	return z
		.object({
			fullName: z.string().trim().min(5, t("fullNameMin")),
			marketName: z.string().trim().min(2, t("marketNameMin")),
			email: z
				.string()
				.trim()
				.pipe(z.email(t("emailInvalid"))),
			whatsapp: z
				.string()
				.refine((value) => whatsappDigits(value).length >= 10, {
					message: t("whatsappInvalid"),
				}),
			password: passwordSchema(t),
			confirmPassword: z.string().min(1, t("confirmRequired")),
			consent: z.boolean().refine((value) => value, {
				message: t("consentRequired"),
			}),
		})
		.refine((data) => data.password === data.confirmPassword, {
			message: t("confirmMismatch"),
			path: ["confirmPassword"],
		});
}

/** Same password rules for sign-up, reset and change password. */
export function passwordSchema(t: Translate) {
	return z
		.string()
		.min(PASSWORD_MIN_LENGTH, t("passwordMin", { min: PASSWORD_MIN_LENGTH }))
		.refine(passwordMeetsAllRules, { message: t("passwordRules") });
}

/** New password + confirmation (reset and change password). */
export function newPasswordSchema(t: Translate) {
	return z
		.object({
			password: passwordSchema(t),
			confirmPassword: z.string().min(1, t("confirmRequired")),
		})
		.refine((data) => data.password === data.confirmPassword, {
			message: t("confirmMismatch"),
			path: ["confirmPassword"],
		});
}
