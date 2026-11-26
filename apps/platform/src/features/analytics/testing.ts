import type {
	KiosksPerformanceData,
	StoresPerformanceData,
} from "./model/types";

export function storesPerformanceFixture(
	patch: Partial<StoresPerformanceData> = {},
): StoresPerformanceData {
	return {
		period: { from: "2026-10-12", to: "2026-11-10" },
		filters: { storeId: null, origin: "all" },
		totals: { stores: 2, impressions: 80, newContacts: 20, conversionRate: 25 },
		stores: [
			{
				storeId: "s1",
				name: "Centro",
				status: "active",
				logoUrl: "https://cdn.test/logo.png",
				primaryColor: "#078738",
				city: "Campinas",
				state: "SP",
				impressions: 60,
				newContacts: 15,
				conversionRate: 25,
				activeKiosks: 2,
				totalKiosks: 2,
				share: 75,
			},
			{
				storeId: "s2",
				name: "Bairro",
				status: "active",
				logoUrl: null,
				primaryColor: "#078738",
				city: null,
				state: null,
				impressions: 20,
				newContacts: 5,
				conversionRate: null,
				activeKiosks: 0,
				totalKiosks: 1,
				share: 25,
			},
		],
		daily: [{ day: "2026-11-10", impressions: 80, newContacts: 20 }],
		...patch,
	};
}

export function kiosksPerformanceFixture(
	patch: Partial<KiosksPerformanceData> = {},
): KiosksPerformanceData {
	return {
		period: { from: "2026-10-12", to: "2026-11-10" },
		filters: { storeId: null, origin: "all" },
		totals: {
			kiosks: 3,
			active: 2,
			inactive: 1,
			impressions: 50,
			newContacts: 10,
			conversionRate: 20,
		},
		kiosks: [
			{
				kioskId: "k1",
				name: "Totem Entrada",
				storeId: "s1",
				storeName: "Centro",
				code: "ABC",
				status: "active",
				lastSeenAt: "2026-11-10T12:00:00Z",
				impressions: 40,
				newContacts: 8,
			},
			{
				kioskId: "k2",
				name: "Totem Caixa",
				storeId: "s1",
				storeName: "Centro",
				code: null,
				status: "pending_activation",
				lastSeenAt: null,
				impressions: 0,
				newContacts: 0,
			},
			{
				kioskId: "k3",
				name: "Totem Fundo",
				storeId: "s2",
				storeName: "Bairro",
				code: "DEF",
				status: "inactive",
				lastSeenAt: null,
				impressions: 5,
				newContacts: 2,
			},
		],
		unattributedImpressions: 5,
		recent: [
			{
				journeyId: "j1",
				storeId: "s1",
				storeName: "Centro",
				kioskId: "k1",
				kioskName: "Totem Entrada",
				origin: "station",
				requestedAt: "2026-11-10T12:00:00Z",
			},
			{
				journeyId: "j2",
				storeId: "s2",
				storeName: "Bairro",
				kioskId: null,
				kioskName: null,
				origin: "simulation",
				requestedAt: "2026-11-09T12:00:00Z",
			},
		],
		...patch,
	};
}
