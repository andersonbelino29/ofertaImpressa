import { DomainError, parse } from "@offer-hub/kernel";
import type {
	Clock,
	EventPublisher,
	Page,
	PageResult,
	StoreFilter,
	StoreNetworkRepositories,
	StoreReferences,
	StoreSort,
	UnitOfWork,
} from "../ports";
import {
	addressOf,
	cnpjOf,
	compact,
	diff,
	maskChanges,
	phoneOf,
} from "../shared/contact";
import { DEFAULT_OPENING_HOURS, normalizeOpeningHours } from "./opening-hours";
import { slugify, uniqueSlug } from "./slug";
import {
	DEFAULT_PRIMARY_COLOR,
	DEFAULT_SECONDARY_COLOR,
	DEFAULT_TIMEZONE,
	type StorePatch,
	type StoreView,
} from "./store";
import {
	openingHoursInputSchema,
	type StoreInput,
	type StorePatchInput,
	storeInputSchema,
	storePatchSchema,
	storeStatusInputSchema,
} from "./store.schemas";

export type StoreServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	references: StoreReferences;
};

export type StoresSummary = { active: number; inactive: number; total: number };

const EXPORT_PAGE_SIZE = 500;

export class StoreService {
	constructor(private readonly deps: StoreServiceDeps) {}

	async create(organizationId: string, raw: unknown): Promise<StoreView> {
		const input = parse(storeInputSchema, raw);
		const fields = this.normalize(input);
		const now = this.deps.clock.now();
		const store = await this.deps.uow.run(async (repos) => {
			await this.assertCompanyUsable(repos, organizationId, input.companyId);
			if (fields.cnpj)
				await this.assertCnpjFree(repos, organizationId, fields.cnpj);
			const slug = await this.freeSlug(repos, organizationId, input.name);
			const created = await repos.stores.insert({
				organizationId,
				companyId: input.companyId,
				name: input.name,
				legalName: input.legalName,
				slug,
				cnpj: fields.cnpj ?? null,
				phone: fields.phone ?? null,
				whatsapp: fields.whatsapp ?? null,
				zipCode: fields.zipCode ?? null,
				street: fields.street ?? null,
				number: fields.number ?? null,
				complement: fields.complement ?? null,
				neighborhood: fields.neighborhood ?? null,
				city: fields.city ?? null,
				state: fields.state ?? null,
				logoUrl: input.logoUrl ?? null,
				primaryColor: input.primaryColor ?? DEFAULT_PRIMARY_COLOR,
				secondaryColor: input.secondaryColor ?? DEFAULT_SECONDARY_COLOR,
				openingHours: fields.openingHours ?? DEFAULT_OPENING_HOURS,
				timezone: DEFAULT_TIMEZONE,
				status: "active",
				createdAt: now,
				updatedAt: now,
			});
			return this.view(repos, organizationId, created.id);
		});
		await this.deps.events.publish("store.created", organizationId, {
			storeId: store.id,
			companyId: store.companyId,
		});
		return store;
	}

	async update(organizationId: string, id: string, raw: unknown) {
		const input = parse(storePatchSchema, raw);
		const current = await this.get(organizationId, id);
		const patch = this.normalize(input);
		const changes = diff(current, patch);
		if (Object.keys(changes).length === 0) return current;
		const store = await this.deps.uow.run(async (repos) => {
			if (patch.companyId && patch.companyId !== current.companyId)
				await this.assertCompanyUsable(repos, organizationId, patch.companyId);
			if (patch.cnpj && patch.cnpj !== current.cnpj)
				await this.assertCnpjFree(repos, organizationId, patch.cnpj);
			if (patch.name && patch.name !== current.name)
				patch.slug = await this.freeSlug(
					repos,
					organizationId,
					patch.name,
					current.slug,
				);
			await repos.stores.update(organizationId, id, {
				...patch,
				updatedAt: this.deps.clock.now(),
			});
			return this.view(repos, organizationId, id);
		});
		await this.deps.events.publish("store.updated", organizationId, {
			storeId: id,
			changes: maskChanges(changes),
		});
		return store;
	}

	/** Replaces the reference schedule (7 days, Monday first). */
	setOpeningHours(organizationId: string, id: string, raw: unknown) {
		const { openingHours } = parse(openingHoursInputSchema, raw);
		return this.update(organizationId, id, { openingHours });
	}

	async changeStatus(organizationId: string, id: string, raw: unknown) {
		const { status } = parse(storeStatusInputSchema, raw);
		const current = await this.get(organizationId, id);
		if (current.status === status) return current;
		const store = await this.deps.uow.run(async (repos) => {
			if (status === "active")
				await this.assertCompanyUsable(
					repos,
					organizationId,
					current.companyId,
				);
			await repos.stores.update(organizationId, id, {
				status,
				updatedAt: this.deps.clock.now(),
			});
			return this.view(repos, organizationId, id);
		});
		await this.deps.events.publish("store.status_changed", organizationId, {
			storeId: id,
			from: current.status,
			to: status,
		});
		return store;
	}

	/** Only a store nothing points at (no Totens, promotions or contacts). */
	async delete(organizationId: string, id: string): Promise<void> {
		await this.get(organizationId, id);
		const references = await this.deps.references.countByStore(
			organizationId,
			id,
		);
		if (references > 0) {
			throw DomainError.conflict("A loja possui histórico.", {
				reason: "has_history",
				fix: "Inative a loja: ela mantém o histórico.",
				details: { references },
			});
		}
		await this.deps.uow.run((repos) => repos.stores.delete(organizationId, id));
		await this.deps.events.publish("store.deleted", organizationId, {
			storeId: id,
		});
	}

	async get(organizationId: string, id: string): Promise<StoreView> {
		const store = await this.deps.uow.repos.stores.findById(organizationId, id);
		if (!store) throw DomainError.notFound("store", id);
		return store;
	}

	list(
		organizationId: string,
		filter: StoreFilter,
		sort: StoreSort,
		page: Page,
	): Promise<PageResult<StoreView>> {
		return this.deps.uow.repos.stores.list(organizationId, filter, sort, page);
	}

	async summary(organizationId: string): Promise<StoresSummary> {
		const counts =
			await this.deps.uow.repos.stores.countByStatus(organizationId);
		return { ...counts, total: counts.active + counts.inactive };
	}

	async *exportRows(
		organizationId: string,
		filter: StoreFilter,
		sort: StoreSort,
	): AsyncGenerator<StoreView> {
		let cursor: string | undefined;
		do {
			const page = await this.list(organizationId, filter, sort, {
				limit: EXPORT_PAGE_SIZE,
				cursor,
			});
			yield* page.items;
			cursor = page.nextCursor ?? undefined;
		} while (cursor);
	}

	private normalize(input: StoreInput | StorePatchInput): StorePatch {
		const patch = compact({
			companyId: input.companyId,
			name: input.name,
			legalName: input.legalName,
			cnpj:
				input.cnpj === undefined
					? undefined
					: input.cnpj
						? cnpjOf(input.cnpj)
						: null,
			phone:
				input.phone === undefined ? undefined : phoneOf(input.phone, "phone"),
			whatsapp:
				input.whatsapp === undefined
					? undefined
					: phoneOf(input.whatsapp, "whatsapp"),
			logoUrl: input.logoUrl,
			primaryColor: input.primaryColor,
			secondaryColor: input.secondaryColor,
			...addressOf(input),
		}) as StorePatch;
		if (input.openingHours) {
			const { hours, errors } = normalizeOpeningHours(input.openingHours);
			if (errors.length) throw DomainError.invalidInput(errors);
			patch.openingHours = hours;
		}
		return patch;
	}

	private async freeSlug(
		repos: StoreNetworkRepositories,
		organizationId: string,
		name: string,
		own?: string,
	) {
		const base = slugify(name);
		const taken = new Set(await repos.stores.slugsLike(organizationId, base));
		if (own) taken.delete(own);
		return uniqueSlug(base, taken);
	}

	private async assertCompanyUsable(
		repos: StoreNetworkRepositories,
		organizationId: string,
		companyId: string,
	) {
		const company = await repos.companies.findById(organizationId, companyId);
		if (company?.status !== "active") {
			throw DomainError.invalidInput(
				[
					{
						path: "companyId",
						message: "Empresa não encontrada ou inativa.",
						code: company ? "inactive" : "not_found",
					},
				],
				"Escolha uma empresa ativa ou cadastre a empresa antes da loja.",
			);
		}
	}

	private async assertCnpjFree(
		repos: StoreNetworkRepositories,
		organizationId: string,
		cnpj: string,
	) {
		if (await repos.stores.findByCnpj(organizationId, cnpj)) {
			throw DomainError.conflict("Já existe uma loja com este CNPJ.", {
				field: "cnpj",
				fix: "Cada unidade tem o seu CNPJ: confira o número.",
			});
		}
	}

	private async view(
		repos: StoreNetworkRepositories,
		organizationId: string,
		id: string,
	): Promise<StoreView> {
		return (await repos.stores.findById(organizationId, id)) as StoreView;
	}
}
