import {
	DomainError,
	daysBetween,
	isDomainError,
	parse,
} from "@offer-hub/kernel";
import type {
	Clock,
	ErpClient,
	ErpConnectionRepository,
	ErpProductRepository,
	EventPublisher,
	SecretCipher,
	StoreLookup,
} from "../ports";
import {
	ERP_PROVIDER,
	type ErpConnectionView,
	type ErpCredentials,
	type ErpProduct,
	type ErpPromotion,
	type StoredErpConnection,
	toConnectionView,
} from "./erp-connection";
import {
	ERP_MESSAGES,
	erpConnectionSaveSchema,
	erpConnectionTestSchema,
	erpImportSchema,
	MAX_PERIOD_DAYS,
} from "./erp-connection.schemas";
import {
	type ErpImportedPromotion,
	mapLimited,
	productsToRead,
	toErpImportedPromotions,
} from "./erp-promotions";

export type ErpServiceDeps = {
	connections: ErpConnectionRepository;
	products: ErpProductRepository;
	client: ErpClient;
	cipher: SecretCipher;
	stores: StoreLookup;
	events: EventPublisher;
	clock: Clock;
};

export type ErpImportResult = {
	promotions: ErpImportedPromotion[];
	/** Products the ERP did not answer (their items keep the code as text). */
	warning: string | null;
	products: { total: number; cached: number; read: number; missing: number };
};

/** One step of an import, so the screen can show what is happening. */
export type ErpImportProgress =
	| { step: "listing"; page: number }
	| { step: "listed"; page: number; count: number }
	| { step: "products"; total: number; pending: number; cached: number }
	| {
			step: "product";
			index: number;
			total: number;
			code: string;
			state: "reading" | "found" | "missing";
	  }
	| { step: "stopped"; message: string };

export type ErpImportListener = (event: ErpImportProgress) => void;

/** Pages read per import (100 promotions each). */
export const MAX_PAGES = 20;
export const PAGE_SIZE = 100;
/** Product data younger than this is not read again. */
export const PRODUCT_CACHE_DAYS = 7;
export const PRODUCT_READS_AT_ONCE = 6;

export const missingProductsWarning = (count: number, reason: string | null) =>
	`${count} produto(s) sem descrição no Sysmo${reason ? `: ${reason}` : "."} Confira as descrições antes de publicar.`;

function fieldError(path: string, message: string, code = "invalid") {
	return new DomainError("invalid_input", message, {
		fix: message,
		errors: [{ path, message, code }],
	});
}

/** Sysmo connection (Configurações › Integrações) and the promotion import. */
export class ErpService {
	constructor(private readonly deps: ErpServiceDeps) {}

	async getConnection(
		organizationId: string,
	): Promise<ErpConnectionView | null> {
		const stored = await this.deps.connections.find(organizationId);
		return stored ? toConnectionView(stored) : null;
	}

	async saveConnection(
		organizationId: string,
		raw: unknown,
	): Promise<ErpConnectionView> {
		const input = parse(erpConnectionSaveSchema, raw);
		const existing = await this.deps.connections.find(organizationId);
		if (!input.password && !existing)
			throw fieldError("password", ERP_MESSAGES.passwordRequired, "required");

		const storeIds = input.storeCodes.map((s) => s.storeId);
		const found = await this.deps.stores.findStores(organizationId, storeIds);
		const active = new Set(
			found.filter((s) => s.status === "active").map((s) => s.id),
		);
		const missing = storeIds.findIndex((id) => !active.has(id));
		if (missing !== -1)
			throw fieldError(
				`storeCodes.${missing}.storeId`,
				ERP_MESSAGES.storeUnavailable,
				"unavailable",
			);

		const now = this.deps.clock.now();
		const ready = input.enabled && input.storeCodes.length > 0;
		const saved = await this.deps.connections.save({
			organizationId,
			provider: ERP_PROVIDER,
			baseUrl: input.baseUrl,
			username: input.username,
			partnerKey: input.partnerKey,
			passwordCipher: input.password
				? await this.deps.cipher.encrypt(input.password)
				: (existing as StoredErpConnection).passwordCipher,
			enabled: input.enabled,
			storeCodes: input.storeCodes,
			syncRequestedAt: ready ? now : null,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
		});
		await this.deps.events.publish("erp_connection.saved", organizationId, {
			provider: ERP_PROVIDER,
			enabled: saved.enabled,
			stores: saved.storeCodes.length,
			passwordChanged: Boolean(input.password),
		});
		return toConnectionView(saved);
	}

	/** Tries the credentials of the form (empty password = the saved one). */
	async testConnection(
		organizationId: string,
		raw: unknown,
	): Promise<{ message: string }> {
		const input = parse(erpConnectionTestSchema, raw);
		let password = input.password;
		if (!password) {
			const existing = await this.deps.connections.find(organizationId);
			if (!existing)
				throw fieldError("password", ERP_MESSAGES.passwordRequired, "required");
			password = await this.deps.cipher.decrypt(existing.passwordCipher);
		}
		await this.deps.client.ping({ ...input, password });
		return { message: ERP_MESSAGES.connected };
	}

	/** Promotions of the ERP whose vigência touches the period. Nothing is saved. */
	async importPromotions(
		organizationId: string,
		raw: unknown,
		onProgress?: ErpImportListener,
	): Promise<ErpImportResult> {
		const period = parse(erpImportSchema, raw);
		if (daysBetween(period.from, period.to) > MAX_PERIOD_DAYS)
			throw fieldError("to", ERP_MESSAGES.periodTooLong);

		const connection = await this.deps.connections.find(organizationId);
		if (!connection)
			throw new DomainError("erp_not_configured", ERP_MESSAGES.notConfigured, {
				status: 409,
				fix: ERP_MESSAGES.notConfigured,
			});
		if (!connection.enabled)
			throw new DomainError("erp_disabled", ERP_MESSAGES.disabled, {
				status: 409,
				fix: ERP_MESSAGES.disabled,
			});
		if (connection.storeCodes.length === 0)
			throw new DomainError("erp_no_stores", ERP_MESSAGES.noStores, {
				status: 409,
				fix: ERP_MESSAGES.noStores,
			});

		const credentials: ErpCredentials = {
			baseUrl: connection.baseUrl,
			username: connection.username,
			partnerKey: connection.partnerKey,
			password: await this.deps.cipher.decrypt(connection.passwordCipher),
		};
		const promotions = await this.readPromotions(
			credentials,
			period,
			onProgress,
		);
		const wanted = productsToRead(promotions, connection.storeCodes);
		const products = await this.readProducts(
			organizationId,
			credentials,
			wanted,
			onProgress,
		);
		const missing = wanted.size - products.map.size;
		return {
			promotions: toErpImportedPromotions(
				promotions,
				products.map,
				connection.storeCodes,
			),
			warning:
				missing > 0 ? missingProductsWarning(missing, products.reason) : null,
			products: {
				total: wanted.size,
				cached: products.cached,
				read: products.read,
				missing,
			},
		};
	}

	private async readPromotions(
		credentials: ErpCredentials,
		period: { from: string; to: string },
		onProgress?: ErpImportListener,
	): Promise<ErpPromotion[]> {
		const all: ErpPromotion[] = [];
		for (let page = 1; page <= MAX_PAGES; page++) {
			onProgress?.({ step: "listing", page });
			const result = await this.deps.client.listPromotions(credentials, {
				...period,
				page,
				pageSize: PAGE_SIZE,
			});
			all.push(...result.promotions);
			onProgress?.({ step: "listed", page, count: all.length });
			if (page >= result.totalPages || result.promotions.length === 0) break;
		}
		return all;
	}

	/**
	 * Cached products first; the rest from the ERP, a few at a time. The first
	 * ERP failure stops the reading (it is usually the same for every product).
	 */
	private async readProducts(
		organizationId: string,
		credentials: ErpCredentials,
		wanted: Map<string, string>,
		onProgress?: ErpImportListener,
	) {
		const now = this.deps.clock.now();
		const since = new Date(
			now.getTime() - PRODUCT_CACHE_DAYS * 24 * 60 * 60 * 1000,
		);
		const map = new Map<string, ErpProduct>();
		const cached =
			wanted.size === 0
				? []
				: await this.deps.products.findFresh(
						organizationId,
						[...wanted.keys()],
						since,
					);
		for (const product of cached) map.set(product.code, product);

		let reason: string | null = null;
		const pending = [...wanted].filter(([code]) => !map.has(code));
		onProgress?.({
			step: "products",
			total: wanted.size,
			pending: pending.length,
			cached: cached.length,
		});
		let nextIndex = 0;
		const read = await mapLimited(
			pending,
			PRODUCT_READS_AT_ONCE,
			async ([code, storeCode]) => {
				if (reason) return null;
				const index = ++nextIndex;
				const progress = { index, total: pending.length, code };
				onProgress?.({ step: "product", ...progress, state: "reading" });
				try {
					const product = await this.deps.client.getProduct(
						credentials,
						code,
						storeCode,
					);
					onProgress?.({
						step: "product",
						...progress,
						state: product ? "found" : "missing",
					});
					return product;
				} catch (error) {
					if (!isDomainError(error)) throw error;
					if (!reason)
						onProgress?.({ step: "stopped", message: error.message });
					reason ??= error.message;
					onProgress?.({ step: "product", ...progress, state: "missing" });
					return null;
				}
			},
		);
		const fresh = read.filter((p): p is ErpProduct => p !== null);
		for (const product of fresh) map.set(product.code, product);
		if (fresh.length > 0)
			await this.deps.products.upsertMany(organizationId, fresh, now);
		return { map, cached: cached.length, read: fresh.length, reason };
	}
}
