import type { TextModel } from "@offer-hub/ai";
import type { Database } from "@offer-hub/db";
import { systemClock } from "@offer-hub/kernel";
import type { PromotionsDeps } from "../module";
import { createAiDescriptionNormalizer } from "./ai/ai-description-normalizer";
import { createAiReportReader } from "./ai/ai-report-reader";
import { createAesSecretCipher } from "./crypto/aes-secret-cipher";
import { createErpConnectionRepository } from "./repositories/erp-connection.repository";
import { createErpProductRepository } from "./repositories/erp-product.repository";
import { createXlsxSheetReader } from "./sheets/xlsx-sheet-reader";
import {
	createSysmoClient,
	type SysmoClientOptions,
} from "./sysmo/sysmo-client";
import { createUnitOfWork } from "./unit-of-work";

/** Everything promotions builds itself; the app adds `events` and `stores`. */
export function createPromotionsInfra(options: {
	db: Database;
	model: TextModel;
	/** Server secret the ERP password key is derived from. */
	secret: string;
	sysmo?: SysmoClientOptions;
}): Pick<
	PromotionsDeps,
	| "uow"
	| "clock"
	| "sheets"
	| "reports"
	| "normalizer"
	| "erpConnections"
	| "erpProducts"
	| "erpClient"
	| "cipher"
> {
	return {
		uow: createUnitOfWork(options.db),
		clock: systemClock,
		sheets: createXlsxSheetReader(),
		reports: createAiReportReader(options.model),
		normalizer: createAiDescriptionNormalizer(options.model),
		erpConnections: createErpConnectionRepository(options.db),
		erpProducts: createErpProductRepository(options.db),
		erpClient: createSysmoClient(options.sysmo),
		cipher: createAesSecretCipher(options.secret),
	};
}

export { createAiDescriptionNormalizer } from "./ai/ai-description-normalizer";
export { createAiReportReader } from "./ai/ai-report-reader";
export { createAesSecretCipher } from "./crypto/aes-secret-cipher";
export { createErpConnectionRepository } from "./repositories/erp-connection.repository";
export { createErpProductRepository } from "./repositories/erp-product.repository";
export { createXlsxSheetReader } from "./sheets/xlsx-sheet-reader";
export { createSysmoClient, SYSMO_MESSAGES } from "./sysmo/sysmo-client";
export { createRepositories, createUnitOfWork, UOW_SPAN } from "./unit-of-work";
