/**
 * api-auth accepts passwords from this length (`minPasswordLength` in
 * `@offer-hub/auth`). Every password form uses the same rules.
 */
export const PASSWORD_MIN_LENGTH = 10;

export const PASSWORD_RULE_IDS = [
	"length",
	"lower",
	"upper",
	"number",
	"special",
] as const;

export type PasswordRuleId = (typeof PASSWORD_RULE_IDS)[number];

const PASSWORD_RULE_TESTS: Record<PasswordRuleId, (value: string) => boolean> =
	{
		length: (value) => value.length >= PASSWORD_MIN_LENGTH,
		lower: (value) => /[a-z]/.test(value),
		upper: (value) => /[A-Z]/.test(value),
		number: (value) => /\d/.test(value),
		special: (value) => /[^A-Za-z0-9]/.test(value),
	};

export function passwordRuleMet(id: PasswordRuleId, value: string) {
	return PASSWORD_RULE_TESTS[id](value);
}

export function passwordMeetsAllRules(value: string) {
	return PASSWORD_RULE_IDS.every((id) => passwordRuleMet(id, value));
}

/** 0 very weak … 3 strong, from how many rules the password meets. */
export function passwordStrength(value: string): 0 | 1 | 2 | 3 {
	const met = PASSWORD_RULE_IDS.filter((id) =>
		passwordRuleMet(id, value),
	).length;
	if (met <= 1) return 0;
	if (met <= 2) return 1;
	if (met <= 4) return 2;
	return 3;
}
