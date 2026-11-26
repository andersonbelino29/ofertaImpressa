import type { DashboardOverview } from "./model/types";

/** `/v1/me` payloads with the analytics permissions. */
export const ME_ANALYTICS = {
	manager: {
		kind: "user",
		organizationId: "org-1",
		role: "owner",
		permissions: {
			report: ["read"],
			storeFlow: ["read", "update"],
			store: ["read"],
		},
		user: { id: "u-1", name: "Owner", email: "o@acme.com", image: null },
	},
	viewer: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: { report: ["read"], store: ["read"] },
		user: { id: "u-2", name: "Viewer", email: "v@acme.com", image: null },
	},
	none: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: {},
		user: { id: "u-3", name: "Nobody", email: "n@acme.com", image: null },
	},
} as const;

export const STORES = [
	{ id: "s1", name: "Centro" },
	{ id: "s2", name: "Bairro" },
];

const zeroWeek = [0, 0, 0, 0, 0, 0, 0];

export function overviewFixture(
	patch: Partial<DashboardOverview> = {},
): DashboardOverview {
	return {
		period: {
			from: "2026-11-04",
			to: "2026-11-10",
			days: 7,
			previousFrom: "2026-10-28",
			previousTo: "2026-11-03",
		},
		filters: { storeId: null, origin: "all" },
		today: "2026-11-10",
		flowToday: { coupons: 1420 },
		kpis: {
			impressions: {
				value: 120,
				previous: 100,
				variation: { kind: "up", percent: 20 },
				flowRate: 8.45,
				flowNote: null,
			},
			newContacts: {
				value: 30,
				previous: 40,
				variation: { kind: "down", percent: 25 },
				rate: 25,
			},
			declined: {
				value: 50,
				previous: 0,
				variation: { kind: "new", percent: null },
				rate: 41.7,
			},
			registered: {
				value: 20,
				previous: 20,
				variation: { kind: "none", percent: null },
				rate: 16.7,
			},
			activeOffers: {
				promotions: 3,
				items: 42,
				variation: { kind: "current", percent: null },
			},
			monitoredStores: {
				value: 2,
				variation: { kind: "current", percent: null },
			},
			kiosks: {
				active: 2,
				total: 3,
				variation: { kind: "current", percent: null },
			},
			contactsBase: {
				value: 900,
				previous: 870,
				variation: { kind: "up", percent: 3.4 },
			},
		},
		daily: [
			{ day: "2026-11-09", impressions: 60, newContacts: 10 },
			{ day: "2026-11-10", impressions: 60, newContacts: 20 },
		],
		funnel: {
			impressions: 120,
			answered: 100,
			accepted: 30,
			newContacts: 30,
			registered: 20,
		},
		behavior: {
			accepted: 30,
			registered: 20,
			declined: 50,
			unanswered: 20,
			answered: 100,
			recurrenceRate: 20,
		},
		hours: Array.from({ length: 24 }, (_, hour) => ({
			hour,
			impressions: hour === 10 ? 40 : 0,
		})),
		heatmap: {
			rows: [
				{ storeId: "s1", name: "Centro", weekdays: [10, 0, 0, 0, 0, 0, 5] },
				{ storeId: "s2", name: "Bairro", weekdays: zeroWeek },
			],
			max: 10,
		},
		ranking: [
			{
				storeId: "s1",
				name: "Centro",
				impressions: 100,
				newContacts: 25,
				activeOffers: 2,
			},
			{
				storeId: "s2",
				name: "Bairro",
				impressions: 20,
				newContacts: 5,
				activeOffers: 0,
			},
		],
		insights: [
			{ kind: "store_without_offers", storeId: "s2", name: "Bairro" },
			{ kind: "inactive_kiosk", kioskId: "k3", name: "Totem 3", storeId: "s2" },
			{ kind: "peak_hour", hour: 10, impressions: 40 },
			{
				kind: "leader",
				storeId: "s1",
				name: "Centro",
				impressions: 100,
				newContacts: 25,
			},
		],
		alerts: { storesWithoutOffers: 1, inactiveKiosks: 1 },
		...patch,
	};
}
