import { describe, expect, it } from "vitest";
import {
	maskWhatsapp,
	newPasswordSchema,
	normalizeEmail,
	SIGN_UP_DEFAULTS,
	signUpSchema,
	whatsappDigits,
} from "./sign-up";

const t = (key: string) => key;
const valid = {
	fullName: "João da Silva",
	marketName: "Mercado Central",
	email: "joao@mercado.com.br",
	whatsapp: "(48) 99999-9999",
	password: "Mercado@2026",
	confirmPassword: "Mercado@2026",
	consent: true,
};

function issues(values: Record<string, unknown>) {
	const result = signUpSchema(t).safeParse(values);
	const first: Record<string, string> = {};
	for (const issue of result.error?.issues ?? [])
		first[issue.path.join(".")] ??= issue.message;
	return first;
}

describe("sign-up model", () => {
	it("masks and cleans the WhatsApp, normalizes the e-mail", () => {
		expect(maskWhatsapp("48999999999")).toBe("(48) 99999-9999");
		expect(maskWhatsapp("4833334444")).toBe("(48) 3333-4444");
		expect(whatsappDigits("(48) 99999-99991")).toBe("48999999999");
		expect(normalizeEmail("  Ana@Mercado.COM ")).toBe("ana@mercado.com");
	});

	it("accepts the MVP fields", () => {
		expect(signUpSchema(t).safeParse(valid).success).toBe(true);
	});

	it("explains every invalid field", () => {
		expect(issues({ ...SIGN_UP_DEFAULTS })).toMatchObject({
			fullName: "fullNameMin",
			marketName: "marketNameMin",
			email: "emailInvalid",
			whatsapp: "whatsappInvalid",
			password: "passwordMin",
			confirmPassword: "confirmRequired",
			consent: "consentRequired",
		});
		expect(issues({ ...valid, fullName: " Ana " }).fullName).toBe(
			"fullNameMin",
		);
		expect(issues({ ...valid, whatsapp: "(48) 9999" }).whatsapp).toBe(
			"whatsappInvalid",
		);
		expect(
			issues({
				...valid,
				password: "mercado2026",
				confirmPassword: "mercado2026",
			}).password,
		).toBe("passwordRules");
		expect(
			issues({ ...valid, confirmPassword: "Outra@2026x" }).confirmPassword,
		).toBe("confirmMismatch");
	});

	it("validates a new password and its confirmation", () => {
		const schema = newPasswordSchema(t);
		expect(
			schema.safeParse({
				password: "Mercado@2026",
				confirmPassword: "Mercado@2026",
			}).success,
		).toBe(true);
		expect(
			schema.safeParse({ password: "Mercado@2026", confirmPassword: "x" }).error
				?.issues[0]?.message,
		).toBe("confirmMismatch");
		expect(
			schema.safeParse({ password: "Mercado@2026", confirmPassword: "" }).error
				?.issues[0]?.message,
		).toBe("confirmRequired");
	});
});
