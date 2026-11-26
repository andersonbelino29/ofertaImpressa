import { DomainError, parse } from "@offer-hub/kernel";
import { kioskNotFound } from "../kiosks/kiosk";
import type {
	Clock,
	KiosksRepositories,
	StoreLookup,
	StoreSummary,
	UnitOfWork,
} from "../ports";
import { type KioskLayout, type ResolvedLayout, resolveLayout } from "./layout";
import { layoutInputSchema, layoutQuerySchema } from "./layout.schemas";

export type LayoutServiceDeps = {
	uow: UnitOfWork;
	clock: Clock;
	stores: StoreLookup;
};

export type LayoutView = {
	storeId: string;
	kioskId: string | null;
	layout: ResolvedLayout;
	updatedAt: Date | null;
};

export const KIOSK_NOT_IN_STORE = "Totem não pertence à loja.";

export class LayoutService {
	constructor(private readonly deps: LayoutServiceDeps) {}

	/** The layout the kiosk (or the store default) shows, with its source. */
	async get(organizationId: string, raw: unknown): Promise<LayoutView> {
		const query = parse(layoutQuerySchema, raw);
		const store = await this.findStore(organizationId, query.storeId);
		const kioskId = query.kioskId ?? null;
		if (kioskId)
			await this.assertKioskOfStore(organizationId, store.id, kioskId);
		return this.resolve(this.deps.uow.repos, organizationId, store, kioskId);
	}

	/** Resolves for a store already loaded (snapshot, simulation). */
	async resolve(
		repos: KiosksRepositories,
		organizationId: string,
		store: StoreSummary,
		kioskId: string | null,
	): Promise<LayoutView> {
		const [kioskRow, storeRow] = await Promise.all([
			kioskId
				? repos.layouts.find(organizationId, store.id, kioskId)
				: Promise.resolve(null),
			repos.layouts.find(organizationId, store.id, null),
		]);
		return {
			storeId: store.id,
			kioskId,
			layout: resolveLayout({
				kiosk: kioskRow,
				store: storeRow,
				branding: store,
			}),
			updatedAt: (kioskRow ?? storeRow)?.updatedAt ?? null,
		};
	}

	async save(organizationId: string, raw: unknown): Promise<KioskLayout> {
		const input = parse(layoutInputSchema, raw);
		await this.findStore(organizationId, input.storeId);
		const kioskId = input.kioskId ?? null;
		if (kioskId)
			await this.assertKioskOfStore(organizationId, input.storeId, kioskId);
		return this.deps.uow.run((repos) =>
			repos.layouts.upsert({
				organizationId,
				storeId: input.storeId,
				kioskId,
				style: input.style,
				title: input.title,
				message: input.message,
				buttonLabel: input.buttonLabel,
				primaryColor: input.primaryColor,
				secondaryColor: input.secondaryColor,
				logoUrl: input.logoUrl,
				updatedAt: this.deps.clock.now(),
			}),
		);
	}

	private async findStore(organizationId: string, storeId: string) {
		const store = await this.deps.stores.findStore(organizationId, storeId);
		if (!store)
			throw DomainError.notFound("store", storeId, "Selecione uma loja.");
		return store;
	}

	private async assertKioskOfStore(
		organizationId: string,
		storeId: string,
		kioskId: string,
	) {
		const kiosk = await this.deps.uow.repos.kiosks.findById(
			organizationId,
			kioskId,
		);
		if (!kiosk) throw kioskNotFound(kioskId);
		if (kiosk.storeId !== storeId) {
			throw DomainError.invalidInput(
				[{ path: "kioskId", message: KIOSK_NOT_IN_STORE, code: "other_store" }],
				"Escolha um Totem da loja selecionada.",
			);
		}
	}
}
