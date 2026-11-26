import { DomainError, parse } from "@offer-hub/kernel";
import type {
	Clock,
	EventPublisher,
	FieldChanges,
	KioskFilter,
	KioskSort,
	Page,
	PageResult,
	StoreLookup,
	UnitOfWork,
} from "../ports";
import {
	canChangeKioskStatus,
	canDeleteKiosk,
	generateKioskCode,
	type Kiosk,
	kioskNotFound,
} from "./kiosk";
import {
	kioskActivationInputSchema,
	kioskInputSchema,
	kioskPatchSchema,
	kioskStatusInputSchema,
} from "./kiosk.schemas";

export type KioskServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	stores: StoreLookup;
	/** License code generator (tests inject a deterministic one). */
	generateCode?: () => string;
};

export type KiosksSummary = {
	total: number;
	active: number;
	pendingActivation: number;
	inactive: number;
};

const TRACKED_FIELDS = [
	"storeId",
	"name",
	"printerModel",
	"screenInches",
	"orientation",
	"paperWidth",
] as const;

const CODE_ATTEMPTS = 8;

export class KioskService {
	constructor(private readonly deps: KioskServiceDeps) {}

	async create(organizationId: string, raw: unknown): Promise<Kiosk> {
		const input = parse(kioskInputSchema, raw);
		await this.assertActiveStore(organizationId, input.storeId);
		const now = this.deps.clock.now();
		const kiosk = await this.deps.uow.run((repos) =>
			repos.kiosks.insert({
				organizationId,
				...input,
				code: null,
				status: "pending_activation",
				licensePlan: null,
				paymentMethod: null,
				activatedAt: null,
				lastSeenAt: null,
				createdAt: now,
				updatedAt: now,
			}),
		);
		await this.deps.events.publish("kiosk.created", organizationId, {
			kioskId: kiosk.id,
			storeId: kiosk.storeId,
		});
		return kiosk;
	}

	async update(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<Kiosk> {
		const input = parse(kioskPatchSchema, raw);
		const current = await this.get(organizationId, id);
		const changes: FieldChanges = {};
		for (const field of TRACKED_FIELDS) {
			const to = input[field];
			if (to !== undefined && to !== current[field]) {
				changes[field] = { from: current[field], to };
			}
		}
		if (Object.keys(changes).length === 0) return current;
		if (changes.storeId)
			await this.assertActiveStore(organizationId, String(changes.storeId.to));

		const kiosk = await this.deps.uow.run((repos) =>
			repos.kiosks.update(organizationId, id, {
				...Object.fromEntries(
					Object.entries(changes).map(([k, v]) => [k, v.to]),
				),
				updatedAt: this.deps.clock.now(),
			}),
		);
		await this.deps.events.publish("kiosk.updated", organizationId, {
			kioskId: id,
			changes,
		});
		return kiosk;
	}

	/**
	 * Homologation license: no real charge. The kiosk becomes `active` and gets
	 * its permanent code (10 uppercase hex chars, unique).
	 */
	async activate(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<Kiosk> {
		const input = parse(kioskActivationInputSchema, raw);
		const current = await this.get(organizationId, id);
		if (current.status !== "pending_activation") {
			throw new DomainError(
				"invalid_transition",
				"Este Totem já foi ativado.",
				{
					details: { entity: "kiosk", from: current.status, to: "active" },
					fix: "Use Ativar/Inativar para mudar a situação de um Totem já licenciado.",
				},
			);
		}
		await this.assertActiveStore(organizationId, current.storeId);
		const now = this.deps.clock.now();
		const kiosk = await this.deps.uow.run(async (repos) => {
			const code = await this.freeCode((code) => repos.kiosks.codeExists(code));
			return repos.kiosks.update(organizationId, id, {
				code,
				status: "active",
				licensePlan: input.plan,
				paymentMethod: input.paymentMethod,
				activatedAt: now,
				updatedAt: now,
			});
		});
		await this.deps.events.publish("kiosk.activated", organizationId, {
			kioskId: id,
			storeId: kiosk.storeId,
			plan: input.plan,
			paymentMethod: input.paymentMethod,
		});
		return kiosk;
	}

	async changeStatus(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<Kiosk> {
		const { status } = parse(kioskStatusInputSchema, raw);
		const current = await this.get(organizationId, id);
		if (!canChangeKioskStatus(current.status, status)) {
			const pending = current.status === "pending_activation";
			throw new DomainError(
				"invalid_transition",
				pending
					? "O Totem ainda aguarda ativação."
					: `O Totem já está ${status === "active" ? "habilitado" : "inativo"}.`,
				{
					details: { entity: "kiosk", from: current.status, to: status },
					fix: pending
						? "Ative o Totem (licença de homologação) antes de habilitá-lo."
						: "Atualize a tela para ver a situação atual do Totem.",
				},
			);
		}
		const kiosk = await this.deps.uow.run((repos) =>
			repos.kiosks.update(organizationId, id, {
				status,
				updatedAt: this.deps.clock.now(),
			}),
		);
		await this.deps.events.publish("kiosk.status_changed", organizationId, {
			kioskId: id,
			from: current.status,
			to: status,
		});
		return kiosk;
	}

	/** Only while waiting for activation; afterwards it keeps its history. */
	async delete(organizationId: string, id: string): Promise<void> {
		const current = await this.get(organizationId, id);
		if (!canDeleteKiosk(current.status)) {
			throw DomainError.conflict(
				"Só é possível excluir um Totem aguardando ativação.",
				{
					reason: "activated",
					fix: "Inative o Totem: ele mantém o histórico de impressões.",
					details: { status: current.status },
				},
			);
		}
		await this.deps.uow.run((repos) => repos.kiosks.delete(organizationId, id));
		await this.deps.events.publish("kiosk.deleted", organizationId, {
			kioskId: id,
		});
	}

	async get(organizationId: string, id: string): Promise<Kiosk> {
		const kiosk = await this.deps.uow.repos.kiosks.findById(organizationId, id);
		if (!kiosk) throw kioskNotFound(id);
		return kiosk;
	}

	list(
		organizationId: string,
		filter: KioskFilter,
		sort: KioskSort,
		page: Page,
	): Promise<PageResult<Kiosk>> {
		return this.deps.uow.repos.kiosks.list(organizationId, filter, sort, page);
	}

	async summary(organizationId: string): Promise<KiosksSummary> {
		const counts =
			await this.deps.uow.repos.kiosks.countByStatus(organizationId);
		return {
			total: counts.active + counts.inactive + counts.pending_activation,
			active: counts.active,
			pendingActivation: counts.pending_activation,
			inactive: counts.inactive,
		};
	}

	private async assertActiveStore(organizationId: string, storeId: string) {
		const store = await this.deps.stores.findStore(organizationId, storeId);
		if (store?.status !== "active") {
			throw DomainError.invalidInput(
				[
					{
						path: "storeId",
						message: "Selecione uma loja ativa.",
						code: store ? "inactive" : "not_found",
					},
				],
				"Cadastre ou ative a loja antes de cadastrar um Totem.",
			);
		}
	}

	private async freeCode(
		exists: (code: string) => Promise<boolean>,
	): Promise<string> {
		const generate = this.deps.generateCode ?? generateKioskCode;
		for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
			const code = generate();
			if (!(await exists(code))) return code;
		}
		throw DomainError.conflict("Não foi possível gerar um código único.", {
			reason: "code_exhausted",
			fix: "Tente ativar o Totem novamente.",
		});
	}
}
