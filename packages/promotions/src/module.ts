import { ErpService } from "./core/erp/erp.service";
import { ErpSyncService } from "./core/erp/erp-sync.service";
import { ImportService } from "./core/imports/import.service";
import { NormalizationService } from "./core/normalization/normalization.service";
import type {
	Clock,
	DescriptionNormalizer,
	ErpClient,
	ErpConnectionRepository,
	ErpProductRepository,
	EventPublisher,
	ReportReader,
	SecretCipher,
	SheetReader,
	StoreLookup,
	UnitOfWork,
} from "./core/ports";
import { PromotionService } from "./core/promotions/promotion.service";
import { createOfferCatalog } from "./core/public-api";

export type PromotionsDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	/** store-network's `StoreDirectory` (only `findStores`). */
	stores: StoreLookup;
	sheets: SheetReader;
	reports: ReportReader;
	normalizer: DescriptionNormalizer;
	/** ERP (Sysmo) connection, product cache, API and password cipher. */
	erpConnections: ErpConnectionRepository;
	erpProducts: ErpProductRepository;
	erpClient: ErpClient;
	cipher: SecretCipher;
	/** Id of a new group of copies (uuid). */
	newId?: () => string;
};

export function createPromotionsModule(deps: PromotionsDeps) {
	const newId = deps.newId ?? (() => crypto.randomUUID());
	const normalization = new NormalizationService({
		normalizer: deps.normalizer,
	});
	const erp = new ErpService({
		connections: deps.erpConnections,
		products: deps.erpProducts,
		client: deps.erpClient,
		cipher: deps.cipher,
		stores: deps.stores,
		events: deps.events,
		clock: deps.clock,
	});
	return {
		promotions: new PromotionService({
			...deps,
			newId,
		}),
		normalization,
		imports: new ImportService({
			sheets: deps.sheets,
			reports: deps.reports,
			normalization,
		}),
		catalog: createOfferCatalog(deps.uow),
		erp,
		sync: new ErpSyncService({
			erp,
			connections: deps.erpConnections,
			uow: deps.uow,
			events: deps.events,
			clock: deps.clock,
			newId,
		}),
	};
}

export type PromotionsModule = ReturnType<typeof createPromotionsModule>;
