/** Public env for the Totem Next app (see `.env.example`). */
export const API_URL =
	process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:3000";

/** Sent as `?version=` on station snapshot heartbeats. */
export const APP_VERSION =
	process.env.NEXT_PUBLIC_APP_VERSION?.trim() || "totem-0.1.0";
