import { DomainError, parse } from "@offer-hub/kernel";
import type {
	Clock,
	CompanyFilter,
	CompanySort,
	EventPublisher,
	Page,
	PageResult,
	StoreNetworkRepositories,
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
import type { CompanyPatch, CompanyView } from "./company";
import {
	type CompanyInput,
	type CompanyPatchInput,
	companyInputSchema,
	companyPatchSchema,
	companyStatusInputSchema,
} from "./company.schemas";

export type CompanyServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
};

export type CompaniesSummary = {
	active: number;
	inactive: number;
	total: number;
};

function requiredPhone(raw: string, path: string): string {
	return phoneOf(raw, path) as string;
}

export class CompanyService {
	constructor(private readonly deps: CompanyServiceDeps) {}

	async create(organizationId: string, raw: unknown): Promise<CompanyView> {
		const input = parse(companyInputSchema, raw);
		const fields = this.normalize(input) as Required<CompanyPatch>;
		const now = this.deps.clock.now();
		const company = await this.deps.uow.run(async (repos) => {
			await this.assertCnpjFree(repos, organizationId, fields.cnpj);
			const created = await repos.companies.insert({
				organizationId,
				legalName: input.legalName,
				tradeName: input.tradeName,
				cnpj: fields.cnpj,
				email: input.email,
				whatsapp: fields.whatsapp,
				phone: fields.phone ?? null,
				zipCode: fields.zipCode ?? null,
				street: fields.street ?? null,
				number: fields.number ?? null,
				complement: fields.complement ?? null,
				neighborhood: fields.neighborhood ?? null,
				city: fields.city ?? null,
				state: fields.state ?? null,
				status: "active",
				createdAt: now,
				updatedAt: now,
			});
			return this.view(repos, organizationId, created.id);
		});
		await this.deps.events.publish("company.created", organizationId, {
			companyId: company.id,
		});
		return company;
	}

	async update(organizationId: string, id: string, raw: unknown) {
		const input = parse(companyPatchSchema, raw);
		const current = await this.get(organizationId, id);
		const patch = this.normalize(input);
		const changes = diff(current, patch);
		if (Object.keys(changes).length === 0) return current;
		const company = await this.deps.uow.run(async (repos) => {
			if (patch.cnpj && patch.cnpj !== current.cnpj)
				await this.assertCnpjFree(repos, organizationId, patch.cnpj);
			await repos.companies.update(organizationId, id, {
				...patch,
				updatedAt: this.deps.clock.now(),
			});
			return this.view(repos, organizationId, id);
		});
		await this.deps.events.publish("company.updated", organizationId, {
			companyId: id,
			changes: maskChanges(changes),
		});
		return company;
	}

	async changeStatus(organizationId: string, id: string, raw: unknown) {
		const { status } = parse(companyStatusInputSchema, raw);
		const current = await this.get(organizationId, id);
		if (current.status === status) return current;
		const company = await this.deps.uow.run(async (repos) => {
			await repos.companies.update(organizationId, id, {
				status,
				updatedAt: this.deps.clock.now(),
			});
			return this.view(repos, organizationId, id);
		});
		await this.deps.events.publish("company.status_changed", organizationId, {
			companyId: id,
			from: current.status,
			to: status,
		});
		return company;
	}

	/** Only a company without stores can be deleted. */
	async delete(organizationId: string, id: string): Promise<void> {
		await this.get(organizationId, id);
		await this.deps.uow.run(async (repos) => {
			const stores = await repos.stores.countByCompany(organizationId, id);
			if (stores > 0) {
				throw DomainError.conflict("A empresa possui lojas cadastradas.", {
					reason: "has_stores",
					fix: "Exclua ou mova as lojas antes, ou inative a empresa.",
					details: { stores },
				});
			}
			await repos.companies.delete(organizationId, id);
		});
		await this.deps.events.publish("company.deleted", organizationId, {
			companyId: id,
		});
	}

	async get(organizationId: string, id: string): Promise<CompanyView> {
		const company = await this.deps.uow.repos.companies.findById(
			organizationId,
			id,
		);
		if (!company) throw DomainError.notFound("company", id);
		return company;
	}

	list(
		organizationId: string,
		filter: CompanyFilter,
		sort: CompanySort,
		page: Page,
	): Promise<PageResult<CompanyView>> {
		return this.deps.uow.repos.companies.list(
			organizationId,
			filter,
			sort,
			page,
		);
	}

	async summary(organizationId: string): Promise<CompaniesSummary> {
		const counts =
			await this.deps.uow.repos.companies.countByStatus(organizationId);
		return { ...counts, total: counts.active + counts.inactive };
	}

	private normalize(input: CompanyInput | CompanyPatchInput): CompanyPatch {
		return compact({
			legalName: input.legalName,
			tradeName: input.tradeName,
			email: input.email?.toLowerCase(),
			cnpj: input.cnpj === undefined ? undefined : cnpjOf(input.cnpj),
			whatsapp:
				input.whatsapp === undefined
					? undefined
					: requiredPhone(input.whatsapp, "whatsapp"),
			phone:
				input.phone === undefined ? undefined : phoneOf(input.phone, "phone"),
			...addressOf(input),
		}) as CompanyPatch;
	}

	private async assertCnpjFree(
		repos: StoreNetworkRepositories,
		organizationId: string,
		cnpj: string,
	) {
		if (await repos.companies.findByCnpj(organizationId, cnpj)) {
			throw DomainError.conflict("Já existe uma empresa com este CNPJ.", {
				field: "cnpj",
				fix: "Confira o CNPJ: cada empresa é cadastrada uma vez.",
			});
		}
	}

	private async view(
		repos: StoreNetworkRepositories,
		organizationId: string,
		id: string,
	): Promise<CompanyView> {
		return (await repos.companies.findById(organizationId, id)) as CompanyView;
	}
}
