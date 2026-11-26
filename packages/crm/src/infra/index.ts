import type { Database } from "@offer-hub/db";
import { systemClock } from "@offer-hub/kernel";
import type { CrmDeps } from "../module";
import { createXlsxSheetReader } from "./sheets/xlsx-sheet-reader";
import { createUnitOfWork } from "./unit-of-work";

/** Drizzle UoW, system clock and the SheetJS reader; `events` and `stores` come from the app. */
export function createCrmInfra(options: {
	db: Database;
}): Pick<CrmDeps, "uow" | "clock" | "sheets"> {
	return {
		uow: createUnitOfWork(options.db),
		clock: systemClock,
		sheets: createXlsxSheetReader(),
	};
}

export { createXlsxSheetReader, toSheet } from "./sheets/xlsx-sheet-reader";
export { createRepositories, createUnitOfWork, UOW_SPAN } from "./unit-of-work";
