import { UFS } from "@offer-hub/kernel";
import { z } from "zod";

/** Optional text: trimmed; `""` becomes `null`. */
export const optionalText = (max: number) =>
	z
		.string()
		.trim()
		.max(max)
		.nullable()
		.optional()
		.overwrite((value) => (value === "" ? null : value));

export const requiredText = (max: number, message: string) =>
	z.string().trim().min(1, message).max(max);

/** Address fields shared by companies and stores, all optional. */
export const addressInputFields = {
	zipCode: optionalText(10).describe("CEP, with or without mask"),
	street: optionalText(160),
	number: optionalText(20),
	complement: optionalText(80),
	neighborhood: optionalText(80),
	city: optionalText(80),
	state: z.enum(UFS).nullable().optional(),
};

export type AddressInput = {
	zipCode?: string | null;
	street?: string | null;
	number?: string | null;
	complement?: string | null;
	neighborhood?: string | null;
	city?: string | null;
	state?: (typeof UFS)[number] | null;
};
