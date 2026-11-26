import type {
	ErpCredentials,
	ErpProduct,
	ErpPromotion,
	StoredErpConnection,
} from "../core/erp/erp-connection";
import type {
	ErpClient,
	ErpConnectionRepository,
	ErpProductRepository,
	SecretCipher,
} from "../core/ports";

export class InMemoryErpConnectionRepository
	implements ErpConnectionRepository
{
	readonly rows = new Map<string, StoredErpConnection>();

	async find(organizationId: string) {
		const row = this.rows.get(organizationId);
		return row ? structuredClone(row) : null;
	}

	async save(connection: StoredErpConnection) {
		const existing = this.rows.get(connection.organizationId);
		const saved = structuredClone({
			...connection,
			createdAt: existing?.createdAt ?? connection.createdAt,
		});
		this.rows.set(connection.organizationId, saved);
		return structuredClone(saved);
	}

	async listReady() {
		return [...this.rows.values()]
			.filter((row) => row.enabled && row.storeCodes.length > 0)
			.map((row) => structuredClone(row));
	}

	async clearSyncRequest(organizationId: string) {
		const row = this.rows.get(organizationId);
		if (!row) return;
		this.rows.set(organizationId, { ...row, syncRequestedAt: null });
	}
}

export class InMemoryErpProductRepository implements ErpProductRepository {
	readonly rows = new Map<string, ErpProduct & { fetchedAt: Date }>();
	readonly upserts: ErpProduct[][] = [];

	private key = (organizationId: string, code: string) =>
		`${organizationId}:${code}`;

	async findFresh(organizationId: string, codes: string[], since: Date) {
		return codes.flatMap((code) => {
			const row = this.rows.get(this.key(organizationId, code));
			if (!row || row.fetchedAt < since) return [];
			const { fetchedAt: _, ...product } = row;
			return [product];
		});
	}

	async upsertMany(
		organizationId: string,
		products: ErpProduct[],
		fetchedAt: Date,
	) {
		this.upserts.push(products);
		for (const product of products)
			this.rows.set(this.key(organizationId, product.code), {
				...product,
				fetchedAt,
			});
	}
}

/** Reversible and readable on purpose: `enc(<plain>)`. */
export class FakeSecretCipher implements SecretCipher {
	async encrypt(plain: string) {
		return `enc(${plain})`;
	}
	async decrypt(cipher: string) {
		return cipher.replace(/^enc\((.*)\)$/s, "$1");
	}
}

/**
 * ERP with the promotions (split in pages of `pageSize`) and products given
 * by the test; `pingError`, `listError` and `productError` make calls fail.
 */
export class FakeErpClient implements ErpClient {
	promotions: ErpPromotion[] = [];
	products = new Map<string, ErpProduct>();
	pingError: Error | null = null;
	listError: Error | null = null;
	productError: Error | null = null;
	/** Ignore the requested page size (to test paging). */
	pageSize: number | null = null;
	readonly pings: ErpCredentials[] = [];
	readonly pages: { from: string; to: string; page: number }[] = [];
	readonly productCalls: { code: string; storeCode: string }[] = [];
	credentials: ErpCredentials | null = null;

	async ping(credentials: ErpCredentials) {
		this.pings.push(credentials);
		if (this.pingError) throw this.pingError;
	}

	async listPromotions(
		credentials: ErpCredentials,
		query: { from: string; to: string; page: number; pageSize: number },
	) {
		this.credentials = credentials;
		this.pages.push({ from: query.from, to: query.to, page: query.page });
		if (this.listError) throw this.listError;
		const size = this.pageSize ?? query.pageSize;
		const start = (query.page - 1) * size;
		return {
			promotions: this.promotions.slice(start, start + size),
			totalPages: Math.max(1, Math.ceil(this.promotions.length / size)),
		};
	}

	async getProduct(_: ErpCredentials, code: string, storeCode: string) {
		this.productCalls.push({ code, storeCode });
		if (this.productError) throw this.productError;
		return this.products.get(code) ?? null;
	}
}

/** The ERP deps of `createPromotionsModule`, all fakes. */
export function fakeErpDeps() {
	return {
		erpConnections: new InMemoryErpConnectionRepository(),
		erpProducts: new InMemoryErpProductRepository(),
		erpClient: new FakeErpClient(),
		cipher: new FakeSecretCipher(),
	};
}
