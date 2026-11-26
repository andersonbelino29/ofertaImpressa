import type { RuntimeScope, StationService } from "@offer-hub/kiosks";
import { Elysia } from "elysia";

export const STATION_ID_HEADER = "x-station-id";
export const STATION_SECRET_HEADER = "x-station-secret";

/**
 * Station credential, NOT the user auth macro: routes declaring
 * `{ station: true }` get `station` (the kiosk, its store and organization)
 * from `x-station-id` + `x-station-secret`, or answer 401.
 */
export function stationAuthPlugin(stations: StationService) {
	return new Elysia({ name: "kiosks-station-auth" }).macro({
		station: {
			async resolve({ request }): Promise<{ station: RuntimeScope }> {
				const station = await stations.authenticate(
					request.headers.get(STATION_ID_HEADER),
					request.headers.get(STATION_SECRET_HEADER),
				);
				return { station };
			},
		},
	});
}

/** OpenAPI note for station routes (no OpenAPI security scheme exists for it). */
export const STATION_CREDENTIAL_NOTE = `Authenticated by the station credential: headers \`${STATION_ID_HEADER}\` (installation id) and \`${STATION_SECRET_HEADER}\` (64 hex). 401 "Estação não autorizada…" when the device was released or the kiosk, store or account is inactive.`;
