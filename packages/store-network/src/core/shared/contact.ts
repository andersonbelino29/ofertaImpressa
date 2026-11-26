import { DomainError, normalizeCnpj, normalizePhone } from "@offer-hub/kernel";
import type { AddressInput } from "./address.schemas";

/** Digits of a phone/WhatsApp, `null` when empty; field error when invalid. */
export function phoneOf(
	raw: string | null | undefined,
	path: string,
): string | null {
	if (!raw) return null;
	const digits = normalizePhone(raw);
	if (!digits) {
		throw DomainError.invalidInput([
			{ path, message: "Telefone inválido.", code: "invalid" },
		]);
	}
	return digits;
}

export function cnpjOf(raw: string, path = "cnpj"): string {
	const cnpj = normalizeCnpj(raw);
	if (!cnpj) {
		throw DomainError.invalidInput([
			{ path, message: "CNPJ inválido.", code: "invalid" },
		]);
	}
	return cnpj;
}

export function zipOf(raw: string | null | undefined, path = "zipCode") {
	if (!raw) return null;
	const digits = raw.replace(/\D/g, "");
	if (digits.length !== 8) {
		throw DomainError.invalidInput([
			{ path, message: "CEP inválido.", code: "invalid" },
		]);
	}
	return digits;
}

/** Undefined keys left out, so a patch only carries what was sent. */
export function compact<T extends Record<string, unknown>>(
	value: T,
): Partial<T> {
	const out: Partial<T> = {};
	for (const [key, v] of Object.entries(value)) {
		if (v !== undefined) (out as Record<string, unknown>)[key] = v;
	}
	return out;
}

/** Fields whose value changes, as `{ from, to }`. */
export function diff<T extends Record<string, unknown>>(
	current: T,
	patch: Partial<T>,
): Record<string, { from: unknown; to: unknown }> {
	const changes: Record<string, { from: unknown; to: unknown }> = {};
	for (const [key, to] of Object.entries(patch)) {
		const from = current[key];
		if (JSON.stringify(from) !== JSON.stringify(to))
			changes[key] = { from, to };
	}
	return changes;
}

const PERSONAL = new Set(["email", "whatsapp", "phone"]);

/** Changes for events/audit: contact data is never carried in clear. */
export function maskChanges(
	changes: Record<string, { from: unknown; to: unknown }>,
) {
	return Object.fromEntries(
		Object.entries(changes).map(([key, change]) =>
			PERSONAL.has(key) ? [key, { from: "***", to: "***" }] : [key, change],
		),
	);
}

/** Address fields that were sent, normalized (CEP → 8 digits). */
export function addressOf(input: AddressInput) {
	return compact({
		zipCode: input.zipCode === undefined ? undefined : zipOf(input.zipCode),
		street: input.street,
		number: input.number,
		complement: input.complement,
		neighborhood: input.neighborhood,
		city: input.city,
		state: input.state,
	});
}
