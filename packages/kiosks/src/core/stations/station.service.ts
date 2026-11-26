import { DomainError, localDate, parse } from "@offer-hub/kernel";
import {
	type Kiosk,
	type KioskOrientation,
	kioskNotFound,
	type PaperWidth,
} from "../kiosks/kiosk";
import type { ResolvedLayout } from "../layouts/layout";
import type { LayoutService } from "../layouts/layout.service";
import type {
	AccountAccess,
	Clock,
	EventPublisher,
	OfferSource,
	StoreLookup,
	StoreSummary,
	UnitOfWork,
} from "../ports";
import {
	generatePairingCode,
	type InstallationInfo,
	isPairingUsable,
	isSameDevice,
	isStationSecret,
	normalizeAppVersion,
	normalizePairingCode,
	PAIRING_TTL_MS,
	sha256Hex,
} from "./station";
import { stationActivationInputSchema } from "./station.schemas";

export type StationServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	stores: StoreLookup;
	offers: OfferSource;
	access: AccountAccess;
	layouts: LayoutService;
	/** Pairing code generator (tests inject a deterministic one). */
	generatePairingCode?: () => string;
};

/** Who is operating the runtime: a paired station or an admin simulation. */
export type RuntimeScope = {
	organizationId: string;
	store: StoreSummary;
	kiosk: Kiosk | null;
	origin: "station" | "simulation";
};

export type StationSnapshot = {
	kiosk: {
		id: string;
		name: string;
		code: string | null;
		paperWidth: PaperWidth;
		orientation: KioskOrientation;
	} | null;
	store: {
		id: string;
		name: string;
		logoUrl: string | null;
		primaryColor: string;
		secondaryColor: string;
	};
	layout: ResolvedLayout;
	offers: {
		promotions: number;
		items: number;
		categories: { name: string; items: number }[];
		fingerprint: string;
	};
	serverTime: Date;
};

export const STATION_UNAUTHORIZED =
	"Estação não autorizada. Confira o vínculo no administrativo.";
export const PAIRING_REQUIRES_ACTIVE =
	"Habilite o Totem e confira seu acesso à loja.";
export const PAIRING_INVALID =
	"Código de instalação inválido ou expirado. Gere outro no administrativo.";
export const PAIRING_USED = "Código de instalação já utilizado.";
export const KIOSK_ALREADY_LINKED =
	"Totem já vinculado. Libere o equipamento pelo administrativo.";
export const DEVICE_LINKED_ELSEWHERE =
	"Este equipamento já está vinculado a outro Totem. Libere-o pelo administrativo.";
export const STATION_INACTIVE = "Código inválido, loja ou Totem inativo.";
export const SIMULATION_STORE_UNAVAILABLE =
	"Loja da simulação não encontrada ou inativa.";
export const KIOSK_NOT_IN_SIMULATION_STORE =
	"Totem não pertence à loja da simulação.";

const unauthorized = () =>
	new DomainError("unauthenticated", STATION_UNAUTHORIZED, {
		status: 401,
		fix: "Ative o equipamento novamente pela tela /totem.",
	});

export class StationService {
	constructor(private readonly deps: StationServiceDeps) {}

	/** Admin: temporary code (10 min) for the device of an active kiosk. */
	async createPairingCode(
		organizationId: string,
		kioskId: string,
	): Promise<{ code: string; expiresAt: Date }> {
		const kiosk = await this.findKiosk(organizationId, kioskId);
		const store = await this.deps.stores.findStore(
			organizationId,
			kiosk.storeId,
		);
		const allowed =
			kiosk.status === "active" &&
			store?.status === "active" &&
			(await this.deps.access.hasAccess(organizationId));
		if (!allowed) {
			throw DomainError.conflict(PAIRING_REQUIRES_ACTIVE, {
				reason: "kiosk_not_active",
				fix: "Ative o Totem e confira se a loja e a conta estão ativas.",
			});
		}
		const code = (this.deps.generatePairingCode ?? generatePairingCode)();
		const now = this.deps.clock.now();
		const expiresAt = new Date(now.getTime() + PAIRING_TTL_MS);
		const codeHash = await sha256Hex(code);
		await this.deps.uow.run((repos) =>
			repos.pairingCodes.upsert({
				kioskId,
				organizationId,
				codeHash,
				expiresAt,
				usedAt: null,
				createdAt: now,
			}),
		);
		return { code, expiresAt };
	}

	/** "Liberar para troca de equipamento": the current device stops operating. */
	async release(organizationId: string, kioskId: string): Promise<void> {
		await this.findKiosk(organizationId, kioskId);
		const installation = await this.deps.uow.repos.installations.findByKiosk(
			organizationId,
			kioskId,
		);
		await this.deps.uow.run(async (repos) => {
			await repos.installations.delete(organizationId, kioskId);
			await repos.pairingCodes.delete(organizationId, kioskId);
		});
		if (installation) {
			await this.deps.events.publish(
				"kiosk.installation_released",
				organizationId,
				{ kioskId },
			);
		}
	}

	async installation(
		organizationId: string,
		kioskId: string,
	): Promise<InstallationInfo | null> {
		await this.findKiosk(organizationId, kioskId);
		const installation = await this.deps.uow.repos.installations.findByKiosk(
			organizationId,
			kioskId,
		);
		if (!installation) return null;
		return {
			activatedAt: installation.activatedAt,
			lastSeenAt: installation.lastSeenAt,
			appVersion: installation.appVersion,
		};
	}

	/** Public: the device exchanges the pairing code for its own credential. */
	async activate(
		raw: unknown,
	): Promise<{ kioskId: string; kioskName: string; storeName: string }> {
		const input = parse(stationActivationInputSchema, raw);
		const now = this.deps.clock.now();
		const codeHash = await sha256Hex(normalizePairingCode(input.code));
		const secretHash = await sha256Hex(input.secret);
		const repos = this.deps.uow.repos;

		const pairing = await repos.pairingCodes.findByHash(codeHash);
		if (!pairing || !isPairingUsable(pairing, now)) {
			throw DomainError.invalidInput(
				[{ path: "code", message: PAIRING_INVALID, code: "invalid" }],
				"Gere um novo código em Totens › Instalar no equipamento.",
			);
		}
		const { organizationId, kioskId } = pairing;
		const kiosk = await repos.kiosks.findById(organizationId, kioskId);
		const store = kiosk
			? await this.deps.stores.findStore(organizationId, kiosk.storeId)
			: null;
		if (
			kiosk?.status !== "active" ||
			store?.status !== "active" ||
			!(await this.deps.access.hasAccess(organizationId))
		) {
			throw DomainError.conflict(STATION_INACTIVE, {
				reason: "inactive",
				fix: "Confira no administrativo se o Totem e a loja estão ativos.",
			});
		}

		const result = { kioskId, kioskName: kiosk.name, storeName: store.name };
		const current = await repos.installations.findByKiosk(
			organizationId,
			kioskId,
		);
		if (current) {
			if (isSameDevice(current, input.installationId, secretHash))
				return result;
			throw DomainError.conflict(KIOSK_ALREADY_LINKED, {
				reason: "already_linked",
				fix: "Use “Liberar para troca de equipamento” no administrativo.",
			});
		}
		if (pairing.usedAt) {
			throw DomainError.conflict(PAIRING_USED, {
				reason: "used",
				fix: "Gere outro código de instalação no administrativo.",
			});
		}
		const elsewhere = await repos.installations.findByInstallationId(
			input.installationId,
		);
		if (elsewhere) {
			throw DomainError.conflict(DEVICE_LINKED_ELSEWHERE, {
				reason: "device_linked",
				fix: "Libere o equipamento no Totem anterior ou limpe o vínculo local.",
			});
		}

		await this.deps.uow.run(async (tx) => {
			await tx.installations.insert({
				kioskId,
				organizationId,
				installationId: input.installationId,
				secretHash,
				appVersion: null,
				activatedAt: now,
				lastSeenAt: null,
			});
			await tx.pairingCodes.markUsed(organizationId, kioskId, now);
		});
		await this.deps.events.publish(
			"kiosk.installation_activated",
			organizationId,
			{ kioskId, installationId: input.installationId },
		);
		return result;
	}

	/**
	 * Station credential (`x-station-id` + `x-station-secret`): the kiosk, its
	 * store and the account must be active; otherwise 401.
	 */
	async authenticate(
		installationId: string | null | undefined,
		secret: string | null | undefined,
	): Promise<RuntimeScope> {
		if (
			!installationId ||
			!secret ||
			!isStationSecret(secret) ||
			!/^[0-9a-f-]{36}$/i.test(installationId)
		)
			throw unauthorized();
		const repos = this.deps.uow.repos;
		const installation =
			await repos.installations.findByInstallationId(installationId);
		if (!installation || installation.secretHash !== (await sha256Hex(secret)))
			throw unauthorized();
		const { organizationId, kioskId } = installation;
		const kiosk = await repos.kiosks.findById(organizationId, kioskId);
		if (kiosk?.status !== "active") throw unauthorized();
		const store = await this.deps.stores.findStore(
			organizationId,
			kiosk.storeId,
		);
		if (store?.status !== "active") throw unauthorized();
		if (!(await this.deps.access.hasAccess(organizationId)))
			throw unauthorized();
		return { organizationId, store, kiosk, origin: "station" };
	}

	/** Admin simulation of a store (optionally of one of its kiosks). */
	async simulationScope(
		organizationId: string,
		storeId: string,
		kioskId?: string | null,
	): Promise<RuntimeScope> {
		const store = await this.deps.stores.findStore(organizationId, storeId);
		if (store?.status !== "active") {
			throw new DomainError("not_found", SIMULATION_STORE_UNAVAILABLE, {
				details: { entity: "store", id: storeId },
				fix: "Escolha uma loja ativa para simular.",
			});
		}
		let kiosk: Kiosk | null = null;
		if (kioskId) {
			kiosk = await this.findKiosk(organizationId, kioskId);
			if (kiosk.storeId !== store.id) {
				throw DomainError.invalidInput(
					[
						{
							path: "kioskId",
							message: KIOSK_NOT_IN_SIMULATION_STORE,
							code: "other_store",
						},
					],
					"Escolha um Totem da loja simulada.",
				);
			}
		}
		return { organizationId, store, kiosk, origin: "simulation" };
	}

	/** Every station snapshot is a heartbeat. */
	async heartbeat(scope: RuntimeScope, version?: string | null): Promise<void> {
		if (scope.origin !== "station" || !scope.kiosk) return;
		const { organizationId } = scope;
		const kioskId = scope.kiosk.id;
		const now = this.deps.clock.now();
		await this.deps.uow.run(async (repos) => {
			await repos.installations.touch(
				organizationId,
				kioskId,
				now,
				normalizeAppVersion(version),
			);
			await repos.kiosks.update(organizationId, kioskId, { lastSeenAt: now });
		});
	}

	/** What the runtime needs to render HOME: kiosk, store, layout, offers. */
	async snapshot(scope: RuntimeScope): Promise<StationSnapshot> {
		const { organizationId, store, kiosk } = scope;
		const now = this.deps.clock.now();
		const paperWidth: PaperWidth = kiosk?.paperWidth ?? 80;
		const [layout, offers] = await Promise.all([
			this.deps.layouts.resolve(
				this.deps.uow.repos,
				organizationId,
				store,
				kiosk?.id ?? null,
			),
			this.deps.offers.printableOffers(
				organizationId,
				store.id,
				localDate(now, store.timezone),
				paperWidth,
			),
		]);
		return {
			kiosk: kiosk
				? {
						id: kiosk.id,
						name: kiosk.name,
						code: kiosk.code,
						paperWidth: kiosk.paperWidth,
						orientation: kiosk.orientation,
					}
				: null,
			store: {
				id: store.id,
				name: store.name,
				logoUrl: store.logoUrl,
				primaryColor: store.primaryColor,
				secondaryColor: store.secondaryColor,
			},
			layout: layout.layout,
			offers: {
				promotions: offers.promotions,
				items: offers.items.length,
				categories: offers.categories,
				fingerprint: offers.fingerprint,
			},
			serverTime: now,
		};
	}

	private async findKiosk(organizationId: string, kioskId: string) {
		const kiosk = await this.deps.uow.repos.kiosks.findById(
			organizationId,
			kioskId,
		);
		if (!kiosk) throw kioskNotFound(kioskId);
		return kiosk;
	}
}
