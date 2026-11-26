import { GeoService } from "@offer-hub/geo";
import { FakeAddressLookup, FakeCompanyLookup } from "@offer-hub/geo/testing";
import { createAreaFixture } from "../../testing/area-fixture";
import { geoModule } from "./geo.module";

export type Body<T> = { data: T; meta: Record<string, unknown> };

/** api-platform with only the geo routes and fake providers. */
export async function createGeoFixture() {
	const addresses = new FakeAddressLookup();
	const companies = new FakeCompanyLookup();
	const f = await createAreaFixture((t) =>
		geoModule({
			auth: t.auth,
			geo: new GeoService({ addresses, companies }),
		}),
	);
	return { ...f, addresses, companies };
}
