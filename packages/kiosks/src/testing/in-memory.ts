import {
	DomainError,
	decodeKeyset,
	encodeKeyset,
	type Page,
	type PageResult,
	sortKey,
} from "@offer-hub/kernel";
import { randomUUIDv7 } from "bun";
import type { Journey } from "../core/journeys/journey";
import { KIOSK_STATUSES, type Kiosk } from "../core/kiosks/kiosk";
import type { KioskLayout } from "../core/layouts/layout";
import type {
	InstallationRepository,
	JourneyRepository,
	KioskFilter,
	KioskRepository,
	KioskSort,
	KiosksRepositories,
	LayoutRepository,
	PairingCodeRepository,
	UnitOfWork,
} from "../core/ports";
import type { Installation, PairingCode } from "../core/stations/station";

export type InMemoryState = {
	kiosks: Map<string, Kiosk>;
	layouts: Map<string, KioskLayout>;
	pairingCodes: Map<string, PairingCode>;
	installations: Map<string, Installation>;
	journeys: Map<string, Journey>;
};

export const emptyState = (): InMemoryState => ({
	kiosks: new Map(),
	layouts: new Map(),
	pairingCodes: new Map(),
	installations: new Map(),
	journeys: new Map(),
});

const clone = <T>(value: T): T => structuredClone(value);

type Comparable = string | number;
const compare = (a: Comparable, b: Comparable) =>
	a === b ? 0 : a < b ? -1 : 1;

const STATUS_RANK = (status: string) =>
	(KIOSK_STATUSES as readonly string[]).indexOf(status);

/** Sort value as the cursor carries it (same as the Postgres repository). */
export const KIOSK_SORT_VALUE: Record<
	KioskSort["field"],
	(k: Kiosk) => string
> = {
	name: (k) => k.name,
	createdAt: (k) => k.createdAt.toISOString(),
	status: (k) => k.status,
};

function paginateKiosks(
	rows: Kiosk[],
	sort: KioskSort,
	page: Page,
): PageResult<Kiosk> {
	const sortValue = KIOSK_SORT_VALUE[sort.field];
	const rank = (k: Kiosk): Comparable =>
		sort.field === "status" ? STATUS_RANK(k.status) : sortValue(k);
	const sign = sort.direction === "asc" ? 1 : -1;
	let sorted = [...rows].sort(
		(a, b) => sign * (compare(rank(a), rank(b)) || compare(a.id, b.id)),
	);
	if (page.cursor) {
		const cursor = decodeKeyset(page.cursor, sortKey(sort));
		const cursorRank =
			sort.field === "status" ? STATUS_RANK(cursor.value) : cursor.value;
		sorted = sorted.filter((row) => {
			const c = compare(rank(row), cursorRank) || compare(row.id, cursor.id);
			return sign * c > 0;
		});
	}
	const items = sorted.slice(0, page.limit);
	const last = items.at(-1);
	return {
		items: items.map(clone),
		nextCursor:
			sorted.length > page.limit && last
				? encodeKeyset({
						sort: sortKey(sort),
						value: sortValue(last),
						id: last.id,
					})
				: null,
	};
}

function matches(kiosk: Kiosk, organizationId: string, filter: KioskFilter) {
	if (kiosk.organizationId !== organizationId) return false;
	const search = filter.search?.trim().toLowerCase();
	if (search && !kiosk.name.toLowerCase().includes(search)) return false;
	if (filter.status?.length && !filter.status.includes(kiosk.status))
		return false;
	if (filter.storeIds?.length && !filter.storeIds.includes(kiosk.storeId))
		return false;
	return true;
}

function kioskRepository(state: InMemoryState): KioskRepository {
	const own = (organizationId: string) =>
		[...state.kiosks.values()].filter(
			(k) => k.organizationId === organizationId,
		);
	return {
		async findById(organizationId, id) {
			const kiosk = state.kiosks.get(id);
			return kiosk && kiosk.organizationId === organizationId
				? clone(kiosk)
				: null;
		},
		async codeExists(code) {
			return [...state.kiosks.values()].some((k) => k.code === code);
		},
		async list(organizationId, filter, sort, page) {
			const rows = [...state.kiosks.values()].filter((k) =>
				matches(k, organizationId, filter),
			);
			return paginateKiosks(rows, sort, page);
		},
		async listAll(organizationId, storeIds) {
			return own(organizationId)
				.filter((k) => !storeIds || storeIds.includes(k.storeId))
				.sort((a, b) => compare(a.name, b.name) || compare(a.id, b.id))
				.map(clone);
		},
		async countByStatus(organizationId) {
			const counts = { pending_activation: 0, active: 0, inactive: 0 };
			for (const kiosk of own(organizationId)) counts[kiosk.status] += 1;
			return counts;
		},
		async countByStore(organizationId, storeId) {
			return own(organizationId).filter((k) => k.storeId === storeId).length;
		},
		async insert(kiosk) {
			if (kiosk.code && (await this.codeExists(kiosk.code)))
				throw DomainError.conflict("Código já utilizado", { field: "code" });
			const row = { ...clone(kiosk), id: randomUUIDv7() };
			state.kiosks.set(row.id, row);
			return clone(row);
		},
		async update(organizationId, id, patch) {
			const current = state.kiosks.get(id);
			if (!current || current.organizationId !== organizationId)
				throw DomainError.notFound("kiosk", id);
			if (
				patch.code &&
				[...state.kiosks.values()].some(
					(k) => k.code === patch.code && k.id !== id,
				)
			)
				throw DomainError.conflict("Código já utilizado", { field: "code" });
			const next = { ...current, ...clone(patch) };
			state.kiosks.set(id, next);
			return clone(next);
		},
		async delete(organizationId, id) {
			const current = state.kiosks.get(id);
			if (current?.organizationId !== organizationId) return;
			state.kiosks.delete(id);
			for (const [key, layout] of state.layouts)
				if (layout.kioskId === id) state.layouts.delete(key);
			state.pairingCodes.delete(id);
			state.installations.delete(id);
		},
	};
}

const layoutKey = (org: string, storeId: string, kioskId: string | null) =>
	`${org}:${storeId}:${kioskId ?? "default"}`;

function layoutRepository(state: InMemoryState): LayoutRepository {
	return {
		async find(organizationId, storeId, kioskId) {
			const row = state.layouts.get(
				layoutKey(organizationId, storeId, kioskId),
			);
			return row ? clone(row) : null;
		},
		async upsert(layout) {
			const key = layoutKey(
				layout.organizationId,
				layout.storeId,
				layout.kioskId,
			);
			const id = state.layouts.get(key)?.id ?? randomUUIDv7();
			const row = { ...clone(layout), id };
			state.layouts.set(key, row);
			return clone(row);
		},
	};
}

function pairingCodeRepository(state: InMemoryState): PairingCodeRepository {
	return {
		async findByHash(codeHash) {
			const row = [...state.pairingCodes.values()].find(
				(code) => code.codeHash === codeHash,
			);
			return row ? clone(row) : null;
		},
		async upsert(code) {
			state.pairingCodes.set(code.kioskId, clone(code));
			return clone(code);
		},
		async markUsed(organizationId, kioskId, at) {
			const row = state.pairingCodes.get(kioskId);
			if (row?.organizationId === organizationId) row.usedAt = new Date(at);
		},
		async delete(organizationId, kioskId) {
			if (state.pairingCodes.get(kioskId)?.organizationId === organizationId)
				state.pairingCodes.delete(kioskId);
		},
	};
}

function installationRepository(state: InMemoryState): InstallationRepository {
	return {
		async findByKiosk(organizationId, kioskId) {
			const row = state.installations.get(kioskId);
			return row?.organizationId === organizationId ? clone(row) : null;
		},
		async findByInstallationId(installationId) {
			const row = [...state.installations.values()].find(
				(i) => i.installationId === installationId,
			);
			return row ? clone(row) : null;
		},
		async insert(installation) {
			const taken = [...state.installations.values()].some(
				(i) =>
					i.kioskId === installation.kioskId ||
					i.installationId === installation.installationId,
			);
			if (taken) throw DomainError.conflict("Equipamento já vinculado");
			state.installations.set(installation.kioskId, clone(installation));
			return clone(installation);
		},
		async touch(organizationId, kioskId, at, appVersion) {
			const row = state.installations.get(kioskId);
			if (row?.organizationId !== organizationId) return;
			row.lastSeenAt = new Date(at);
			row.appVersion = appVersion;
		},
		async delete(organizationId, kioskId) {
			if (state.installations.get(kioskId)?.organizationId === organizationId)
				state.installations.delete(kioskId);
		},
	};
}

function journeyRepository(state: InMemoryState): JourneyRepository {
	const own = (organizationId: string) =>
		[...state.journeys.values()].filter(
			(j) => j.organizationId === organizationId,
		);
	return {
		async findById(organizationId, id) {
			const row = state.journeys.get(id);
			return row?.organizationId === organizationId ? clone(row) : null;
		},
		async insert(journey) {
			if (state.journeys.has(journey.id))
				throw DomainError.conflict("Impressão já registrada");
			state.journeys.set(journey.id, clone(journey));
			return clone(journey);
		},
		async update(organizationId, id, patch) {
			const row = state.journeys.get(id);
			if (row?.organizationId !== organizationId)
				throw DomainError.notFound("journey", id);
			const next = { ...row, ...clone(patch) };
			state.journeys.set(id, next);
			return clone(next);
		},
		async facts(organizationId, query) {
			return own(organizationId)
				.filter(
					(j) =>
						j.requestedAt.getTime() >= query.from.getTime() &&
						j.requestedAt.getTime() <= query.to.getTime() &&
						(!query.storeIds || query.storeIds.includes(j.storeId)) &&
						(!query.origin || j.origin === query.origin),
				)
				.sort(
					(a, b) =>
						compare(a.requestedAt.getTime(), b.requestedAt.getTime()) ||
						compare(a.id, b.id),
				)
				.map(clone);
		},
		async countByStore(organizationId, storeId) {
			return own(organizationId).filter((j) => j.storeId === storeId).length;
		},
	};
}

export function createInMemoryRepositories(
	state: InMemoryState = emptyState(),
): KiosksRepositories {
	return {
		kiosks: kioskRepository(state),
		layouts: layoutRepository(state),
		pairingCodes: pairingCodeRepository(state),
		installations: installationRepository(state),
		journeys: journeyRepository(state),
	};
}

/**
 * Runs the work on a copy of the state and commits it only when the work
 * succeeds — the same all-or-nothing behavior as the Postgres unit of work.
 */
export class InMemoryUnitOfWork implements UnitOfWork {
	readonly repos: KiosksRepositories;
	private readonly faults = new Set<string>();

	constructor(readonly state: InMemoryState = emptyState()) {
		this.repos = createInMemoryRepositories(state);
	}

	/** Makes the next call of `repo.method` inside `run` throw. */
	failNext(method: `${keyof KiosksRepositories}.${string}`) {
		this.faults.add(method);
	}

	async run<T>(work: (repos: KiosksRepositories) => Promise<T>): Promise<T> {
		const draft: InMemoryState = {
			kiosks: new Map([...this.state.kiosks].map(([k, v]) => [k, clone(v)])),
			layouts: new Map([...this.state.layouts].map(([k, v]) => [k, clone(v)])),
			pairingCodes: new Map(
				[...this.state.pairingCodes].map(([k, v]) => [k, clone(v)]),
			),
			installations: new Map(
				[...this.state.installations].map(([k, v]) => [k, clone(v)]),
			),
			journeys: new Map(
				[...this.state.journeys].map(([k, v]) => [k, clone(v)]),
			),
		};
		const repos = this.withFaults(createInMemoryRepositories(draft));
		const result = await work(repos);
		for (const key of Object.keys(draft) as (keyof InMemoryState)[]) {
			const target = this.state[key] as Map<string, unknown>;
			target.clear();
			for (const [k, v] of draft[key] as Map<string, unknown>) target.set(k, v);
		}
		return result;
	}

	private withFaults(repos: KiosksRepositories): KiosksRepositories {
		const faults = this.faults;
		const wrapped = {} as Record<string, unknown>;
		for (const [name, repo] of Object.entries(repos)) {
			wrapped[name] = new Proxy(repo as object, {
				get(target, prop, receiver) {
					const value = Reflect.get(target, prop, receiver);
					const key = `${name}.${String(prop)}`;
					if (typeof value !== "function" || !faults.has(key)) return value;
					return (...args: unknown[]) => {
						faults.delete(key);
						void args;
						return Promise.reject(new Error(`injected failure: ${key}`));
					};
				},
			});
		}
		return wrapped as KiosksRepositories;
	}
}
