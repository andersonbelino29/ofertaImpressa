import type { Auth } from "@offer-hub/auth";
import type { GeoService } from "@offer-hub/geo";
import { geoRoutes } from "./geo.routes";
import { geoTag } from "./geo.tag";

export const geoTags = [geoTag];

export function geoModule(deps: { auth: Auth; geo: GeoService }) {
	return geoRoutes(deps);
}
