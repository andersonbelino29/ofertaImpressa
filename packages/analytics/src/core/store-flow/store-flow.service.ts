import { DomainError, parse } from "@offer-hub/kernel";
import type {
	Clock,
	EventPublisher,
	FlowRangeQuery,
	StoreLookup,
	UnitOfWork,
} from "../ports";
import {
	flowValue,
	type StoreDailyFlow,
	type StoreFlowValue,
} from "./store-flow";
import { storeFlowInputSchema, storeFlowKeySchema } from "./store-flow.schemas";

export type StoreFlowServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	stores: StoreLookup;
};

export function storeNotFound(storeId: string) {
	return new DomainError("not_found", "Loja não encontrada.", {
		details: { entity: "store", id: storeId },
		fix: "Selecione uma loja cadastrada na sua conta.",
	});
}

export class StoreFlowService {
	constructor(private readonly deps: StoreFlowServiceDeps) {}

	private async assertStore(organizationId: string, storeId: string) {
		const store = await this.deps.stores.findStore(organizationId, storeId);
		if (!store) throw storeNotFound(storeId);
	}

	/** The value of (store, day), `coupons: null` when never informed. */
	async get(organizationId: string, raw: unknown): Promise<StoreFlowValue> {
		const key = parse(storeFlowKeySchema, raw);
		await this.assertStore(organizationId, key.storeId);
		const flow = await this.deps.uow.repos.flows.find(
			organizationId,
			key.storeId,
			key.day,
		);
		return flowValue(key.storeId, key.day, flow);
	}

	/** Saves the coupons of (store, day), **replacing** any previous value. */
	async save(
		organizationId: string,
		raw: unknown,
		userId: string | null = null,
	): Promise<StoreDailyFlow> {
		const input = parse(storeFlowInputSchema, raw);
		await this.assertStore(organizationId, input.storeId);
		const { flow, previous } = await this.deps.uow.run(async (repos) => {
			const before = await repos.flows.find(
				organizationId,
				input.storeId,
				input.day,
			);
			const saved = await repos.flows.upsert({
				organizationId,
				storeId: input.storeId,
				day: input.day,
				coupons: input.coupons,
				updatedBy: userId,
				updatedAt: this.deps.clock.now(),
			});
			return { flow: saved, previous: before?.coupons ?? null };
		});
		await this.deps.events.publish("store_flow.saved", organizationId, {
			storeId: flow.storeId,
			day: flow.day,
			coupons: flow.coupons,
			previous,
		});
		return flow;
	}

	/** Rows of a date range (indicators). */
	listRange(
		organizationId: string,
		query: FlowRangeQuery,
	): Promise<StoreDailyFlow[]> {
		if (query.storeIds?.length === 0) return Promise.resolve([]);
		return this.deps.uow.repos.flows.listRange(organizationId, query);
	}
}
