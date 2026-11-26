import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import type { KiosksEvents } from "@offer-hub/kiosks";
import { createKiosksInfra } from "@offer-hub/kiosks/infra";
import { createKiosksModule } from "@offer-hub/kiosks/module";
import {
	FakeAccountAccess,
	FakeContactRegistrar,
	FakeOfferSource,
	FakeStoreLookup,
} from "@offer-hub/kiosks/testing";
import { createAreaFixture } from "../../../testing/area-fixture";
import { kiosksModule } from "../kiosks.module";

export type Body<T> = { data: T; meta: Record<string, unknown> };

/**
 * The kiosks module alone on real Better Auth + PGlite, with fakes for the
 * other areas (stores, offers, contacts, account access) and an active store
 * in the owner's organization.
 */
export async function createKiosksFixture(slug = "acme") {
	const stores = new FakeStoreLookup();
	const offers = new FakeOfferSource();
	const contacts = new FakeContactRegistrar();
	const access = new FakeAccountAccess();
	const events = new RecordingEventPublisher<KiosksEvents>();
	const f = await createAreaFixture(
		(t) =>
			kiosksModule({
				auth: t.auth,
				kiosks: createKiosksModule({
					...createKiosksInfra({ db: t.db }),
					stores,
					offers,
					contacts,
					access,
					events,
				}),
			}),
		slug,
	);
	const store = stores.add(f.owner.organizationId);

	/** Station headers of a paired device. */
	const stationHeaders = (installationId: string, secret: string) => ({
		"x-station-id": installationId,
		"x-station-secret": secret,
	});

	const json = async <T = unknown>(res: Response) =>
		((await res.json()) as Body<T>).data;

	return {
		...f,
		stores,
		offers,
		contacts,
		access,
		events,
		store,
		stationHeaders,
		json,
	};
}

export type KiosksFixture = Awaited<ReturnType<typeof createKiosksFixture>>;
