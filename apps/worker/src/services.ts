import { createTextModel } from "@offer-hub/ai";
import { createDb, type Database } from "@offer-hub/db";
import { createPromotionsInfra } from "@offer-hub/promotions/infra";
import { createPromotionsModule } from "@offer-hub/promotions/module";
import { createStoreNetworkInfra } from "@offer-hub/store-network/infra";
import { createStoreNetworkModule } from "@offer-hub/store-network/module";
import { createEvlogEventPublisher } from "@offer-hub/telemetry";
import { ENV } from "./env.server";

export const db: Database = createDb(ENV);

const events = createEvlogEventPublisher();

const storeNetwork = createStoreNetworkModule({
	...createStoreNetworkInfra({ db }),
	events,
	references: {
		async countByStore() {
			return 0;
		},
	},
});

export const promotions = createPromotionsModule({
	...createPromotionsInfra({
		db,
		model: createTextModel({}),
		secret: ENV.BETTER_AUTH_SECRET,
	}),
	events,
	stores: storeNetwork.directory,
});
