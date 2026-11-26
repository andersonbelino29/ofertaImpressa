import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import { createStoreNetworkInfra } from "@offer-hub/store-network/infra";
import { createStoreNetworkModule } from "@offer-hub/store-network/module";
import { FakeStoreReferences } from "@offer-hub/store-network/testing";
import { createAreaFixture } from "../../testing/area-fixture";
import { storeNetworkModule } from "./store-network.module";

export type Body<T> = { data: T; meta: Record<string, unknown> };

/** api-platform with only the store-network routes, on real auth + PGlite. */
export async function createStoreNetworkFixture(slug = "acme") {
	const references = new FakeStoreReferences();
	const events = new RecordingEventPublisher();
	let module: ReturnType<typeof createStoreNetworkModule> | undefined;
	const f = await createAreaFixture((t) => {
		module = createStoreNetworkModule({
			...createStoreNetworkInfra({ db: t.db }),
			events,
			references,
		});
		return storeNetworkModule({ auth: t.auth, storeNetwork: module });
	}, slug);
	return {
		...f,
		references,
		events,
		storeNetwork: module as NonNullable<typeof module>,
	};
}

export const companyBody = (overrides: Record<string, unknown> = {}) => ({
	legalName: "Mercado Central Ltda",
	tradeName: "Mercado Central",
	cnpj: "11.222.333/0001-81",
	email: "contato@mercadocentral.com.br",
	whatsapp: "(48) 99999-1234",
	...overrides,
});

export const storeBody = (
	companyId: string,
	overrides: Record<string, unknown> = {},
) => ({
	companyId,
	name: "Mercado Central Centro",
	legalName: "Mercado Central Ltda",
	city: "Florianópolis",
	state: "SC",
	...overrides,
});
