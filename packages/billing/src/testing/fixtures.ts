import type { BillingEvents } from "../core/ports";
import { DEFAULT_TRIAL_DAYS } from "../core/subscriptions/subscription";
import { createBillingModule } from "../module";
import {
	FixedClock,
	InMemoryUnitOfWork,
	RecordingEventPublisher,
} from "./in-memory";

export const ORG_A = "0190a000-0000-7000-8000-00000000000a";
export const ORG_B = "0190a000-0000-7000-8000-00000000000b";
export const NOW = "2026-11-10T15:00:00.000Z";

export function createTestBilling(trialDays = DEFAULT_TRIAL_DAYS, now = NOW) {
	const clock = new FixedClock(now);
	const events = new RecordingEventPublisher<BillingEvents>();
	const uow = new InMemoryUnitOfWork();
	const module = createBillingModule({ uow, events, clock, trialDays });
	return { ...module, clock, events, uow };
}

export type TestBilling = ReturnType<typeof createTestBilling>;
