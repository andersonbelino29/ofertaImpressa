/** OfertaHub store ↔ ERP company code (Sysmo "empresa"). */
export type ErpStoreCode = { storeId: string; code: string };

/** What every ERP call needs. */
export type ErpCredentials = {
	baseUrl: string;
	username: string;
	password: string;
	/** Sent as `partner_key`. */
	partnerKey: string;
};

export const ERP_PROVIDER = "sysmo" as const;
export const DEFAULT_PARTNER_KEY = "sysmo";

/** As saved: the password only encrypted. */
export type StoredErpConnection = Omit<ErpCredentials, "password"> & {
	organizationId: string;
	provider: typeof ERP_PROVIDER;
	passwordCipher: string;
	enabled: boolean;
	storeCodes: ErpStoreCode[];
	/** Worker syncs before the next tick when set. */
	syncRequestedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
};

/** What the API shows: never the password. */
export type ErpConnectionView = Omit<
	StoredErpConnection,
	"organizationId" | "passwordCipher" | "createdAt" | "syncRequestedAt"
> & { hasPassword: boolean };

export function toConnectionView(
	connection: StoredErpConnection,
): ErpConnectionView {
	return {
		provider: connection.provider,
		baseUrl: connection.baseUrl,
		username: connection.username,
		partnerKey: connection.partnerKey,
		enabled: connection.enabled,
		storeCodes: connection.storeCodes.map((s) => ({ ...s })),
		hasPassword: connection.passwordCipher.length > 0,
		updatedAt: connection.updatedAt,
	};
}

/** A promotion as the ERP adapter read it (prices in reais). */
export type ErpPromotion = {
	code: string;
	name: string;
	/** `YYYY-MM-DD` */
	startsOn: string;
	endsOn: string;
	storeCodes: string[];
	items: ErpPromotionItem[];
};

export type ErpPromotionItem = {
	productCode: string;
	prices: ErpStorePrice[];
};

export type ErpStorePrice = {
	storeCode: string;
	/** Regular price. */
	basePrice: number;
	/** 0 when the offer is a discount or a pack price. */
	promoPrice: number;
	discountPercent: number;
	/** Promotional price of the first quantity band, when any. */
	packPrice: number | null;
};

export type ErpPromotionPage = {
	promotions: ErpPromotion[];
	totalPages: number;
};

/** Product data of the ERP (description, unit, department). */
export type ErpProduct = {
	code: string;
	description: string;
	unit: string;
	department: string | null;
	gtin: string | null;
};
