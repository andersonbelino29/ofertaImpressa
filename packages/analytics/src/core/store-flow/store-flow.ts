/** Largest coupon count a day accepts (Postgres `integer`). */
export const MAX_COUPONS = 2_147_483_647;

export const STORE_FLOW_ERROR =
	"Selecione a loja, a data e uma quantidade inteira válida.";

/** Fluxo da loja: fiscal coupons of a store on a Brasília calendar day. */
export type StoreDailyFlow = {
	organizationId: string;
	storeId: string;
	day: string;
	coupons: number;
	/** Member who saved the value last (null when unknown). */
	updatedBy: string | null;
	updatedAt: Date;
};

/** What the screen asks for a (store, day): `coupons` null = not informed. */
export type StoreFlowValue = {
	storeId: string;
	day: string;
	coupons: number | null;
	updatedAt: Date | null;
};

export function flowValue(
	storeId: string,
	day: string,
	flow: StoreDailyFlow | null,
): StoreFlowValue {
	return {
		storeId,
		day,
		coupons: flow?.coupons ?? null,
		updatedAt: flow?.updatedAt ?? null,
	};
}
