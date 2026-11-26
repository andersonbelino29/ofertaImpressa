import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import type { CrmEvents } from "../core/ports";
import { createCrmModule } from "../module";
import {
	FakeSheetReader,
	FakeStoreLookup,
	FixedClock,
	InMemoryUnitOfWork,
} from "./in-memory";

export const ORG_A = "0190a000-0000-7000-8000-00000000000a";
export const ORG_B = "0190a000-0000-7000-8000-00000000000b";
export const STORE_A = "0190a000-0000-7000-8000-0000000000a1";
export const STORE_A2 = "0190a000-0000-7000-8000-0000000000a2";
export const STORE_INACTIVE = "0190a000-0000-7000-8000-0000000000a3";
export const STORE_B = "0190a000-0000-7000-8000-0000000000b1";

/** `4899912` + 4 digits: a valid mobile number per seed. */
export const whatsappFor = (seed: number) =>
	`4899912${String(seed).padStart(4, "0")}`;

export const contactInput = (overrides: Record<string, unknown> = {}) => ({
	storeId: STORE_A,
	name: "João Silva",
	whatsapp: "(48) 99912-3456",
	consent: true,
	tags: ["Cliente frequente"],
	...overrides,
});

export function createTestCrm() {
	const uow = new InMemoryUnitOfWork();
	const clock = new FixedClock("2026-11-10T12:00:00.000Z");
	const events = new RecordingEventPublisher<CrmEvents>();
	const stores = new FakeStoreLookup();
	const sheets = new FakeSheetReader();
	stores.add(ORG_A, { id: STORE_A, name: "Mercado Centro", status: "active" });
	stores.add(ORG_A, { id: STORE_A2, name: "Mercado Bairro", status: "active" });
	stores.add(ORG_A, {
		id: STORE_INACTIVE,
		name: "Mercado Fechado",
		status: "inactive",
	});
	stores.add(ORG_B, { id: STORE_B, name: "Outro Mercado", status: "active" });
	const module = createCrmModule({ uow, clock, events, stores, sheets });
	return { ...module, uow, clock, events, stores, sheets };
}

export type TestCrm = ReturnType<typeof createTestCrm>;
