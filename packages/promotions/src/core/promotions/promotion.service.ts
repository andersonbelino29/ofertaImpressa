import { DomainError, localDate, parse } from "@offer-hub/kernel";
import type {
	Clock,
	EventPublisher,
	Page,
	PageResult,
	PromotionCounts,
	PromotionFilter,
	PromotionSort,
	StoreLookup,
	UnitOfWork,
} from "../ports";
import {
	type PromotionItem,
	type PromotionListItem,
	type PromotionStatus,
	type PromotionWithItems,
	promotionStatus,
	type StoreRef,
} from "./promotion";
import {
	type PromotionItemInput,
	promotionEnableSchema,
	promotionPublishSchema,
	promotionUpdateSchema,
} from "./promotion.schemas";

export type PromotionServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	stores: StoreLookup;
	/** Id of a new group of copies. */
	newId: () => string;
};

export type PromotionView = PromotionWithItems & {
	status: PromotionStatus;
	store: StoreRef | null;
};

export type PromotionListView = PromotionListItem & {
	status: PromotionStatus;
	store: StoreRef | null;
};

export type PromotionSaveResult = {
	promotion: PromotionView;
	/** Stores where the offer was saved: the original's plus the replicas. */
	stores: number;
	message: string;
};

export const STORE_UNAVAILABLE = "Loja não encontrada ou inativa.";

const toItems = (inputs: PromotionItemInput[]): PromotionItem[] =>
	inputs.map((item, position) => ({
		position,
		sku: item.sku,
		originalDescription: item.originalDescription,
		description: item.description,
		category: item.category,
		priceCents: item.priceCents,
		unit: item.unit,
	}));

export const savedMessage = (stores: number) =>
	`Oferta salva em ${stores} loja(s). A oferta original é mantida.`;

export const publishedMessage = (stores: number) =>
	`Promoção publicada com sucesso em ${stores} loja(s).`;

export class PromotionService {
	constructor(private readonly deps: PromotionServiceDeps) {}

	/** Store-local "today" (Brasília). */
	today(): string {
		return localDate(this.deps.clock.now());
	}

	/** One promotion per store, same `groupId`, in one transaction. */
	async publish(
		organizationId: string,
		raw: unknown,
	): Promise<{ promotions: PromotionView[]; message: string }> {
		const input = parse(promotionPublishSchema, raw);
		const stores = await this.activeStores(
			organizationId,
			input.storeIds,
			"storeIds",
		);
		const now = this.deps.clock.now();
		const groupId = this.deps.newId();
		const items = toItems(input.items);
		const created = await this.deps.uow.run(async (repos) => {
			const result: PromotionWithItems[] = [];
			for (const storeId of input.storeIds) {
				result.push(
					await repos.promotions.insert(
						{
							organizationId,
							storeId,
							groupId,
							name: input.name,
							startsOn: input.startsOn,
							endsOn: input.endsOn,
							enabled: true,
							disabledAt: null,
							source: input.source,
							externalCode: null,
							approval: "approved",
							createdAt: now,
							updatedAt: now,
						},
						items,
					),
				);
			}
			return result;
		});
		await this.deps.events.publish("promotion.published", organizationId, {
			groupId,
			promotionIds: created.map((p) => p.id),
			storeIds: input.storeIds,
			items: items.length,
			source: input.source,
		});
		const today = this.today();
		const byId = new Map(stores.map((s) => [s.id, s]));
		return {
			promotions: created.map((p) =>
				this.view(p, today, byId.get(p.storeId) ?? null),
			),
			message: publishedMessage(created.length),
		};
	}

	/**
	 * Saves this promotion and creates or updates the copy of its group in
	 * each selected store. Each copy is independent afterwards; the original
	 * stays in its store.
	 */
	async update(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<PromotionSaveResult> {
		const input = parse(promotionUpdateSchema, raw);
		const current = await this.find(organizationId, id);
		const targets = input.replicateToStoreIds.filter(
			(storeId) => storeId !== current.storeId,
		);
		await this.activeStores(organizationId, targets, "replicateToStoreIds");
		const now = this.deps.clock.now();
		const items = toItems(input.items);
		const fields = {
			name: input.name,
			startsOn: input.startsOn,
			endsOn: input.endsOn,
			updatedAt: now,
		};
		const saved = await this.deps.uow.run(async (repos) => {
			const updated = await repos.promotions.update(
				organizationId,
				id,
				fields,
				items,
			);
			for (const storeId of targets) {
				const copy = await repos.promotions.findInGroup(
					organizationId,
					current.groupId,
					storeId,
				);
				const state = {
					enabled: current.enabled,
					disabledAt: current.disabledAt,
				};
				if (copy) {
					await repos.promotions.update(
						organizationId,
						copy.id,
						{ ...fields, ...state },
						items,
					);
				} else {
					await repos.promotions.insert(
						{
							organizationId,
							storeId,
							groupId: current.groupId,
							source: current.source,
							externalCode: current.externalCode,
							approval: current.approval,
							createdAt: now,
							...fields,
							...state,
						},
						items,
					);
				}
			}
			return updated;
		});
		await this.deps.events.publish("promotion.updated", organizationId, {
			promotionId: id,
			groupId: current.groupId,
			replicatedTo: targets,
		});
		const stores = 1 + targets.length;
		return {
			promotion: await this.withStore(organizationId, saved),
			stores,
			message: savedMessage(stores),
		};
	}

	/** Inativar: kept until deleted. Disabling a disabled one changes nothing. */
	async disable(organizationId: string, id: string): Promise<PromotionView> {
		const current = await this.find(organizationId, id);
		if (!current.enabled) return this.withStore(organizationId, current);
		const now = this.deps.clock.now();
		const updated = await this.deps.uow.run((repos) =>
			repos.promotions.update(organizationId, id, {
				enabled: false,
				disabledAt: now,
				updatedAt: now,
			}),
		);
		await this.deps.events.publish("promotion.disabled", organizationId, {
			promotionId: id,
		});
		return this.withStore(organizationId, updated);
	}

	/** Reativar with a new vigência. */
	async enable(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<PromotionView> {
		const input = parse(promotionEnableSchema, raw);
		await this.find(organizationId, id);
		const now = this.deps.clock.now();
		const updated = await this.deps.uow.run((repos) =>
			repos.promotions.update(organizationId, id, {
				enabled: true,
				disabledAt: null,
				startsOn: input.startsOn,
				endsOn: input.endsOn,
				updatedAt: now,
			}),
		);
		await this.deps.events.publish("promotion.enabled", organizationId, {
			promotionId: id,
			startsOn: input.startsOn,
			endsOn: input.endsOn,
		});
		return this.withStore(organizationId, updated);
	}

	/**
	 * Approves every copy of the group: pending → approved and enabled.
	 * Then the Totem can print when the vigência covers today.
	 */
	async approve(
		organizationId: string,
		id: string,
	): Promise<{ promotions: PromotionView[]; message: string }> {
		const current = await this.find(organizationId, id);
		if (current.approval !== "pending")
			throw new DomainError(
				"conflict",
				"Esta promoção já foi aprovada ou não veio do Sysmo.",
				{
					status: 409,
					fix: "Escolha uma promoção na aba Pendentes.",
				},
			);
		const now = this.deps.clock.now();
		const updated = await this.deps.uow.run(async (repos) => {
			const group = await repos.promotions.listByGroup(
				organizationId,
				current.groupId,
			);
			const result: PromotionWithItems[] = [];
			for (const copy of group) {
				if (copy.approval !== "pending") {
					result.push(copy);
					continue;
				}
				result.push(
					await repos.promotions.update(organizationId, copy.id, {
						approval: "approved",
						enabled: true,
						disabledAt: null,
						updatedAt: now,
					}),
				);
			}
			return result;
		});
		await this.deps.events.publish("promotion.approved", organizationId, {
			groupId: current.groupId,
			promotionIds: updated.map((p) => p.id),
		});
		const today = this.today();
		const stores = await this.storesById(
			organizationId,
			updated.map((p) => p.storeId),
		);
		return {
			promotions: updated.map((p) =>
				this.view(p, today, stores.get(p.storeId) ?? null),
			),
			message: `Promoção aprovada em ${updated.length} loja(s).`,
		};
	}

	/** Hard delete (the screen confirms first). */
	async delete(organizationId: string, id: string): Promise<void> {
		const current = await this.find(organizationId, id);
		await this.deps.uow.run((repos) =>
			repos.promotions.delete(organizationId, id),
		);
		await this.deps.events.publish("promotion.deleted", organizationId, {
			promotionId: id,
			groupId: current.groupId,
		});
	}

	async get(organizationId: string, id: string): Promise<PromotionView> {
		return this.withStore(organizationId, await this.find(organizationId, id));
	}

	async list(
		organizationId: string,
		filter: PromotionFilter,
		sort: PromotionSort,
		page: Page,
	): Promise<PageResult<PromotionListView>> {
		const today = this.today();
		const result = await this.deps.uow.repos.promotions.list(
			organizationId,
			filter,
			today,
			sort,
			page,
		);
		const stores = await this.storesById(
			organizationId,
			result.items.map((p) => p.storeId),
		);
		return {
			items: result.items.map((p) => ({
				...p,
				status: promotionStatus(p, today),
				store: stores.get(p.storeId) ?? null,
			})),
			nextCursor: result.nextCursor,
		};
	}

	/** Cards: promotions per tab and items of the active ones, today. */
	summary(
		organizationId: string,
		storeIds?: string[],
	): Promise<PromotionCounts> {
		return this.deps.uow.repos.promotions.counts(
			organizationId,
			this.today(),
			storeIds?.length ? storeIds : undefined,
		);
	}

	private async find(
		organizationId: string,
		id: string,
	): Promise<PromotionWithItems> {
		const promotion = await this.deps.uow.repos.promotions.findById(
			organizationId,
			id,
		);
		if (!promotion) throw DomainError.notFound("promotion", id);
		return promotion;
	}

	private view(
		promotion: PromotionWithItems,
		today: string,
		store: StoreRef | null,
	): PromotionView {
		return {
			...promotion,
			status: promotionStatus(promotion, today),
			store: store ? { id: store.id, name: store.name } : null,
		};
	}

	private async withStore(
		organizationId: string,
		promotion: PromotionWithItems,
	): Promise<PromotionView> {
		const stores = await this.storesById(organizationId, [promotion.storeId]);
		return this.view(
			promotion,
			this.today(),
			stores.get(promotion.storeId) ?? null,
		);
	}

	private async storesById(
		organizationId: string,
		ids: string[],
	): Promise<Map<string, StoreRef>> {
		const unique = [...new Set(ids)];
		if (unique.length === 0) return new Map();
		const stores = await this.deps.stores.findStores(organizationId, unique);
		return new Map(stores.map((s) => [s.id, { id: s.id, name: s.name }]));
	}

	/** Every id must be an active store of the organization. */
	private async activeStores(
		organizationId: string,
		ids: string[],
		path: string,
	) {
		if (ids.length === 0) return [];
		const stores = await this.deps.stores.findStores(organizationId, ids);
		const active = new Set(
			stores.filter((s) => s.status === "active").map((s) => s.id),
		);
		const missing = ids.filter((id) => !active.has(id));
		if (missing.length > 0) {
			throw new DomainError("invalid_input", STORE_UNAVAILABLE, {
				fix: STORE_UNAVAILABLE,
				details: { storeIds: missing },
				errors: [{ path, message: STORE_UNAVAILABLE, code: "inactive" }],
			});
		}
		return stores;
	}
}
