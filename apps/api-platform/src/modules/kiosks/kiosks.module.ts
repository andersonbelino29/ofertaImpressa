import type { Auth } from "@offer-hub/auth";
import type { KiosksModule } from "@offer-hub/kiosks/module";
import { Elysia } from "elysia";
import {
	simulationRoutes,
	stationJourneysRoutes,
} from "./journeys/journeys.routes";
import { journeysTag } from "./journeys/journeys.tag";
import { kiosksRoutes } from "./kiosks/kiosks.routes";
import { kiosksTag } from "./kiosks/kiosks.tag";
import { layoutsRoutes } from "./layouts/layouts.routes";
import { kioskLayoutsTag } from "./layouts/layouts.tag";
import {
	stationAdminRoutes,
	stationRuntimeRoutes,
} from "./stations/stations.routes";
import { stationsTag } from "./stations/stations.tag";

export const kiosksTags = [
	kiosksTag,
	kioskLayoutsTag,
	stationsTag,
	journeysTag,
];

/**
 * Totens: admin routes (`/v1/kiosks`, `/v1/kiosk-layouts`, simulation) on the
 * user auth macro, and the station runtime (`/v1/station/*`) on the station
 * credential. CORS must allow `x-station-id` and `x-station-secret`.
 */
export function kiosksModule(deps: { auth: Auth; kiosks: KiosksModule }) {
	return new Elysia({ name: "kiosks-module" })
		.use(simulationRoutes(deps))
		.use(kiosksRoutes(deps))
		.use(stationAdminRoutes(deps))
		.use(layoutsRoutes(deps))
		.use(stationRuntimeRoutes(deps))
		.use(stationJourneysRoutes(deps));
}
