import type { RecordStatus } from "./types";

/** The status a toggle moves to (`active` ↔ `inactive`). */
export const nextStatus = (status: RecordStatus): RecordStatus =>
	status === "active" ? "inactive" : "active";
