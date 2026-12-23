import type { TextModel } from "@offer-hub/ai";
import { createAnalyticsInfra } from "@offer-hub/analytics/infra";
import { createAnalyticsModule } from "@offer-hub/analytics/module";
import { createBillingInfra } from "@offer-hub/billing/infra";
import { createBillingModule } from "@offer-hub/billing/module";
import type { WhatsappGateway } from "@offer-hub/communication";
import { createCommunicationInfra } from "@offer-hub/communication/infra";
import { createCommunicationModule } from "@offer-hub/communication/module";
import { createCrmInfra } from "@offer-hub/crm/infra";
import { createCrmModule } from "@offer-hub/crm/module";
import type { Database } from "@offer-hub/db";
import type { EventMap, EventPublisher } from "@offer-hub/kernel";
import { createKiosksInfra } from "@offer-hub/kiosks/infra";
import { createKiosksModule } from "@offer-hub/kiosks/module";
import type { ErpClient } from "@offer-hub/promotions";
import { createPromotionsInfra } from "@offer-hub/promotions/infra";
import { createPromotionsModule } from "@offer-hub/promotions/module";
import { createStoreNetworkInfra } from "@offer-hub/store-network/infra";
import { createStoreNetworkModule } from "@offer-hub/store-network/module";

export type AreasDeps = {
	db: Database;
	/** One publisher for every area (audited in services.ts). */
	events: EventPublisher<EventMap>;
	model: TextModel;
	trialDays: number;
	/** Server secret the encryption key of the ERP password comes from. */
	secret: string;
	/** Replaces the Sysmo client (tests). */
	erpClient?: ErpClient;
	/** D-API (WhatsApp official API as a provider); unset = WhatsApp disabled. */
	whatsapp?: WhatsappConfig;
	/** Replaces the D-API client (tests). */
	whatsappGateway?: WhatsappGateway;
};

export type WhatsappConfig = {
	/** Server key that calls D-API (`DAPI_API_KEY`). */
	apiKey?: string;
	dapiBaseUrl?: string;
	/** Public key that opens D-API's connect popup (`DAPI_PUBLISHABLE_KEY`). */
	publishableKey?: string;
	/** Public HTTPS base of this API, where D-API posts webhooks. */
	webhookBaseUrl?: string;
};

/**
 * Every business area, wired through each other's public APIs
 * (`.docs/area-contracts.md`). Areas that point at each other (a store can be
 * deleted only without Totens, promotions or contacts) are resolved lazily.
 * Used by `services.ts` and by the whole-app test fixture.
 */
export function createAreas({
	db,
	events,
	model,
	trialDays,
	secret,
	erpClient,
	whatsapp,
	whatsappGateway,
}: AreasDeps) {
	// filled below; the store-network only calls them at request time
	const late: {
		kiosks?: ReturnType<typeof createKiosksModule>;
		promotions?: ReturnType<typeof createPromotionsModule>;
		crm?: ReturnType<typeof createCrmModule>;
	} = {};

	const storeNetwork = createStoreNetworkModule({
		...createStoreNetworkInfra({ db }),
		events,
		references: {
			async countByStore(organizationId, storeId) {
				const counts = await Promise.all([
					late.kiosks?.directory.countByStore(organizationId, storeId) ?? 0,
					late.promotions?.catalog.countByStore(organizationId, storeId) ?? 0,
					late.crm?.directory.countByStore(organizationId, storeId) ?? 0,
				]);
				return counts.reduce((sum, n) => sum + n, 0);
			},
		},
	});
	const stores = storeNetwork.directory;

	const billing = createBillingModule({
		...createBillingInfra({ db }),
		events,
		trialDays,
	});

	const promotions = createPromotionsModule({
		...createPromotionsInfra({ db, model, secret }),
		...(erpClient ? { erpClient } : {}),
		events,
		stores,
	});

	const crm = createCrmModule({ ...createCrmInfra({ db }), events, stores });

	const kiosks = createKiosksModule({
		...createKiosksInfra({ db }),
		events,
		stores,
		offers: promotions.catalog,
		contacts: crm.directory,
		access: billing.access,
	});

	const communication = createCommunicationModule({
		...createCommunicationInfra({
			db,
			dapiApiKey: whatsapp?.apiKey,
			dapiBaseUrl: whatsapp?.dapiBaseUrl,
			gateway: whatsappGateway,
		}),
		whatsapp: {
			publishableKey: whatsapp?.publishableKey?.trim() || null,
			webhookBaseUrl: whatsapp?.webhookBaseUrl?.trim() || null,
		},
		events,
		contacts: crm.directory,
		stores,
		model,
	});

	const analytics = createAnalyticsModule({
		...createAnalyticsInfra({ db }),
		events,
		stores,
		kiosks: kiosks.directory,
		contacts: crm.directory,
		offers: promotions.catalog,
	});

	Object.assign(late, { kiosks, promotions, crm });

	return {
		storeNetwork,
		billing,
		promotions,
		crm,
		kiosks,
		communication,
		analytics,
	};
}

export type Areas = ReturnType<typeof createAreas>;
