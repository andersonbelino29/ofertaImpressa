/** Public env for the Totem Next app (see `.env.example`). */
export const API_URL =
	process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:3000";

/** Sent as `?version=` on station snapshot heartbeats. */
export const APP_VERSION =
	process.env.NEXT_PUBLIC_APP_VERSION?.trim() || "totem-0.1.0";

/** QA APK: show status/code/API on activation failure. Turn off for production. */
export const STATION_DEBUG_ERRORS =
	process.env.NEXT_PUBLIC_STATION_DEBUG_ERRORS?.trim() === "1" ||
	process.env.NEXT_PUBLIC_STATION_DEBUG_ERRORS?.trim() === "true";
