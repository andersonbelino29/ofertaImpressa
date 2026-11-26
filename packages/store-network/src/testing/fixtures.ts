import { normalizeCnpj } from "@offer-hub/kernel";
import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import type { StoreNetworkEvents } from "../core/ports";
import { createStoreNetworkModule } from "../module";
import {
	FakeStoreReferences,
	FixedClock,
	InMemoryUnitOfWork,
} from "./in-memory";

export const ORG_A = "0190a000-0000-7000-8000-00000000000a";
export const ORG_B = "0190a000-0000-7000-8000-00000000000b";

/** A valid CNPJ derived from a number (unique per seed). */
export function cnpjFor(seed: number): string {
	const base = `${String(seed).padStart(8, "0")}0001`;
	for (let suffix = 0; suffix < 100; suffix++) {
		const candidate = base + String(suffix).padStart(2, "0");
		if (normalizeCnpj(candidate)) return candidate;
	}
	throw new Error(`no CNPJ for seed ${seed}`);
}

export const companyInput = (overrides: Record<string, unknown> = {}) => ({
	legalName: "Mercado Central Ltda",
	tradeName: "Mercado Central",
	cnpj: "11.222.333/0001-81",
	email: "contato@mercadocentral.com.br",
	whatsapp: "(48) 99999-1234",
	phone: "(48) 3333-4444",
	zipCode: "88010-000",
	street: "Rua Felipe Schmidt",
	number: "100",
	complement: null,
	neighborhood: "Centro",
	city: "Florianópolis",
	state: "SC",
	...overrides,
});

export const storeInput = (
	companyId: string,
	overrides: Record<string, unknown> = {},
) => ({
	companyId,
	name: "Mercado Central Centro",
	legalName: "Mercado Central Ltda",
	cnpj: "45.997.418/0001-53",
	whatsapp: "(48) 98888-7777",
	zipCode: "88010-001",
	street: "Rua Trajano",
	number: "50",
	neighborhood: "Centro",
	city: "Florianópolis",
	state: "SC",
	...overrides,
});

export function createTestStoreNetwork() {
	const uow = new InMemoryUnitOfWork();
	const clock = new FixedClock();
	const events = new RecordingEventPublisher<StoreNetworkEvents>();
	const references = new FakeStoreReferences();
	const module = createStoreNetworkModule({ uow, clock, events, references });
	return { ...module, uow, clock, events, references };
}

export type TestStoreNetwork = ReturnType<typeof createTestStoreNetwork>;
