import {
	DomainError,
	decodeKeyset,
	encodeKeyset,
	type Page,
	type PageResult,
	sortKey,
} from "@offer-hub/kernel";
import { randomUUIDv7 } from "bun";
import type { RawReportPromotion } from "../core/imports/erp-report";
import type {
	NormalizerInput,
	NormalizerOutput,
} from "../core/normalization/normalizer";
import type {
	DescriptionNormalizer,
	PromotionCounts,
	PromotionFilter,
	PromotionRepository,
	PromotionSort,
	PromotionsRepositories,
	ReportReader,
	SheetReader,
	StoreLookup,
	StoreLookupResult,
	UnitOfWork,
	UploadedFile,
} from "../core/ports";
import {
	type Promotion,
	type PromotionListItem,
	type PromotionWithItems,
	promotionStatus,
} from "../core/promotions/promotion";

export { FixedClock } from "@offer-hub/kernel/testing";

export type InMemoryState = {
	promotions: Map<string, PromotionWithItems>;
};

export const emptyState = (): InMemoryState => ({ promotions: new Map() });

const clone = (promotion: PromotionWithItems): PromotionWithItems => {
	const copy = structuredClone(promotion);
	copy.items.sort((a, b) => a.position - b.position);
	return copy;
};

const SORT_VALUE: Record<PromotionSort["field"], (p: Promotion) => string> = {
	createdAt: (p) => p.createdAt.toISOString(),
	name: (p) => p.name,
	startsOn: (p) => p.startsOn,
};

function compare(a: string, b: string) {
	if (a === b) return 0;
	return a < b ? -1 : 1;
}

function paginate<T extends Promotion>(
	rows: T[],
	sort: PromotionSort,
	page: Page,
): PageResult<T> {
	const value = SORT_VALUE[sort.field];
	const sign = sort.direction === "asc" ? 1 : -1;
	const order = (a: T, b: T) =>
		sign * (compare(value(a), value(b)) || compare(a.id, b.id));
	let sorted = [...rows].sort(order);
	const key = sortKey(sort);
	if (page.cursor) {
		const after = decodeKeyset(page.cursor, key);
		sorted = sorted.filter(
			(row) =>
				sign * (compare(value(row), after.value) || compare(row.id, after.id)) >
				0,
		);
	}
	const items = sorted.slice(0, page.limit);
	const last = items.at(-1);
	return {
		items,
		nextCursor:
			sorted.length > page.limit && last
				? encodeKeyset({ sort: key, value: value(last), id: last.id })
				: null,
	};
}

function promotionRepository(state: InMemoryState): PromotionRepository {
	const ofOrg = (organizationId: string) =>
		[...state.promotions.values()].filter(
			(p) => p.organizationId === organizationId,
		);
	const listItem = ({
		items,
		...p
	}: PromotionWithItems): PromotionListItem => ({
		...structuredClone(p),
		itemCount: items.length,
	});
	const inStores = (p: Promotion, storeIds?: string[]) =>
		!storeIds?.length || storeIds.includes(p.storeId);
	const matches = (p: Promotion, filter: PromotionFilter, today: string) =>
		inStores(p, filter.storeIds) &&
		(!filter.tab || promotionStatus(p, today) === filter.tab) &&
		(!filter.search ||
			p.name.toLowerCase().includes(filter.search.trim().toLowerCase()));

	return {
		async findById(organizationId, id) {
			const p = state.promotions.get(id);
			return p && p.organizationId === organizationId ? clone(p) : null;
		},
		async findInGroup(organizationId, groupId, storeId) {
			const found = ofOrg(organizationId).find(
				(p) => p.groupId === groupId && p.storeId === storeId,
			);
			if (!found) return null;
			const { items: _, ...promotion } = clone(found);
			return promotion;
		},
		async listByGroup(organizationId, groupId) {
			return ofOrg(organizationId)
				.filter((p) => p.groupId === groupId)
				.sort(
					(a, b) =>
						a.createdAt.getTime() - b.createdAt.getTime() ||
						compare(a.id, b.id),
				)
				.map(clone);
		},
		async findByExternalCode(organizationId, storeId, externalCode) {
			const found = ofOrg(organizationId).find(
				(p) => p.storeId === storeId && p.externalCode === externalCode,
			);
			return found ? clone(found) : null;
		},
		async list(organizationId, filter, today, sort, page) {
			const rows = ofOrg(organizationId)
				.filter((p) => matches(p, filter, today))
				.map(listItem);
			return paginate(rows, sort, page);
		},
		async counts(organizationId, today, storeIds) {
			const counts: PromotionCounts = {
				pending: 0,
				active: 0,
				scheduled: 0,
				inactive: 0,
				activeItems: 0,
			};
			for (const p of ofOrg(organizationId)) {
				if (!inStores(p, storeIds)) continue;
				const status = promotionStatus(p, today);
				counts[status] += 1;
				if (status === "active") counts.activeItems += p.items.length;
			}
			return counts;
		},
		async activeOn(organizationId, storeIds, date) {
			return ofOrg(organizationId)
				.filter(
					(p) =>
						storeIds.includes(p.storeId) &&
						promotionStatus(p, date) === "active",
				)
				.sort(
					(a, b) =>
						a.createdAt.getTime() - b.createdAt.getTime() ||
						compare(a.id, b.id),
				)
				.map(clone);
		},
		async countByStore(organizationId, storeId) {
			return ofOrg(organizationId).filter((p) => p.storeId === storeId).length;
		},
		async insert(promotion, items) {
			const created: PromotionWithItems = {
				...structuredClone(promotion),
				id: randomUUIDv7(),
				items: structuredClone(items),
			};
			state.promotions.set(created.id, created);
			return clone(created);
		},
		async update(organizationId, id, patch, items) {
			const current = state.promotions.get(id);
			if (!current || current.organizationId !== organizationId)
				throw DomainError.notFound("promotion", id);
			const next: PromotionWithItems = {
				...current,
				...structuredClone(patch),
				items: items ? structuredClone(items) : current.items,
			};
			state.promotions.set(id, next);
			return clone(next);
		},
		async delete(organizationId, id) {
			const current = state.promotions.get(id);
			if (current?.organizationId === organizationId)
				state.promotions.delete(id);
		},
	};
}

export function createInMemoryRepositories(
	state: InMemoryState,
): PromotionsRepositories {
	return { promotions: promotionRepository(state) };
}

export class InMemoryUnitOfWork implements UnitOfWork {
	readonly repos: PromotionsRepositories;
	private readonly faults = new Set<string>();

	constructor(readonly state: InMemoryState = emptyState()) {
		this.repos = createInMemoryRepositories(state);
	}

	/** The next call of `promotions.<method>` inside `run` throws. */
	failNext(method: `promotions.${keyof PromotionRepository}`) {
		this.faults.add(method);
	}

	async run<T>(
		work: (repos: PromotionsRepositories) => Promise<T>,
	): Promise<T> {
		const snapshot = structuredClone(this.state.promotions);
		try {
			return await work(this.withFaults(this.repos));
		} catch (error) {
			this.state.promotions.clear();
			for (const [k, v] of snapshot) this.state.promotions.set(k, v);
			throw error;
		}
	}

	private withFaults(repos: PromotionsRepositories): PromotionsRepositories {
		if (this.faults.size === 0) return repos;
		const faults = this.faults;
		return {
			promotions: new Proxy(repos.promotions, {
				get(target, prop, receiver) {
					const value = Reflect.get(target, prop, receiver);
					const key = `promotions.${String(prop)}`;
					if (typeof value !== "function" || !faults.has(key)) return value;
					return async () => {
						faults.delete(key);
						throw new Error(`injected failure: ${key}`);
					};
				},
			}),
		};
	}
}

/** store-network's directory, with stores added by the test. */
export class FakeStoreLookup implements StoreLookup {
	private readonly stores = new Map<
		string,
		StoreLookupResult & { organizationId: string }
	>();

	add(
		organizationId: string,
		store: Partial<StoreLookupResult> & { id?: string } = {},
	): StoreLookupResult {
		const created = {
			id: store.id ?? randomUUIDv7(),
			name: store.name ?? "Loja Centro",
			status: store.status ?? ("active" as const),
		};
		this.stores.set(created.id, { ...created, organizationId });
		return created;
	}

	async findStores(organizationId: string, ids: string[]) {
		return ids.flatMap((id) => {
			const store = this.stores.get(id);
			return store && store.organizationId === organizationId
				? [{ id: store.id, name: store.name, status: store.status }]
				: [];
		});
	}
}

/** Returns the rows given by the test (or a CSV parsed naively). */
export class FakeSheetReader implements SheetReader {
	rows: string[][] | null = null;
	readonly files: UploadedFile[] = [];

	async readRows(file: UploadedFile): Promise<string[][]> {
		this.files.push(file);
		if (this.rows) return this.rows;
		return new TextDecoder()
			.decode(file.bytes)
			.split(/\r?\n/)
			.filter((line) => line.trim())
			.map((line) => line.split(/[;,]/));
	}
}

/** Answers with the promotions given by the test, or throws `error`. */
export class FakeReportReader implements ReportReader {
	promotions: RawReportPromotion[] = [];
	error: Error | null = null;
	readonly files: UploadedFile[] = [];

	async readReport(file: UploadedFile): Promise<RawReportPromotion[]> {
		this.files.push(file);
		if (this.error) throw this.error;
		return this.promotions;
	}
}

/**
 * Normalizer that upper-cases nothing: answers `description` in Title Case
 * with a fixed category, or throws `error`; `configured = false` mimics no AI.
 */
export class FakeDescriptionNormalizer implements DescriptionNormalizer {
	readonly provider = "fake";
	readonly model = "fake-model";
	configured = true;
	error: Error | null = null;
	answer: ((input: NormalizerInput) => NormalizerOutput) | null = null;
	readonly calls: NormalizerInput[][] = [];

	isConfigured() {
		return this.configured;
	}

	async normalize(items: NormalizerInput[]): Promise<NormalizerOutput[]> {
		this.calls.push(items);
		if (this.error) throw this.error;
		const answer =
			this.answer ??
			((item: NormalizerInput) => ({
				sku: item.sku,
				description: `IA ${item.description}`,
				category: item.currentCategory,
			}));
		return items.map(answer);
	}
}
