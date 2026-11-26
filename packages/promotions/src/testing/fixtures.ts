import { FixedClock, RecordingEventPublisher } from "@offer-hub/kernel/testing";
import type { PromotionsEvents } from "../core/ports";
import { createPromotionsModule } from "../module";
import {
	FakeErpClient,
	FakeSecretCipher,
	InMemoryErpConnectionRepository,
	InMemoryErpProductRepository,
} from "./erp-fakes";
import {
	FakeDescriptionNormalizer,
	FakeReportReader,
	FakeSheetReader,
	FakeStoreLookup,
	InMemoryUnitOfWork,
} from "./in-memory";

export const ORG_A = "0190a000-0000-7000-8000-00000000000a";
export const ORG_B = "0190a000-0000-7000-8000-00000000000b";
export const GROUP_ID = "0190a000-0000-7000-8000-0000000000aa";
/** 2026-09-16 12:00 in Brasília. */
export const NOW = "2026-09-16T15:00:00.000Z";
export const TODAY = "2026-09-16";

export const itemInput = (overrides: Record<string, unknown> = {}) => ({
	sku: "1001",
	originalDescription: "PIC BOV RESF KG",
	description: "Picanha Bovina Resfriada",
	category: "acougue",
	priceCents: 7990,
	unit: "kg",
	...overrides,
});

export const publishInput = (
	storeIds: string[],
	overrides: Record<string, unknown> = {},
) => ({
	storeIds,
	name: "Ofertas da semana",
	startsOn: "2026-09-15",
	endsOn: "2026-09-20",
	source: "manual",
	items: [
		itemInput(),
		itemInput({
			sku: "1002",
			originalDescription: "CERV HEIN LN 330ML",
			description: "Cerveja Heineken Long Neck 330ml",
			category: "bebidas",
			priceCents: 599,
			unit: "UN",
		}),
	],
	...overrides,
});

export function createTestPromotions() {
	const uow = new InMemoryUnitOfWork();
	const clock = new FixedClock(NOW);
	const events = new RecordingEventPublisher<PromotionsEvents>();
	const stores = new FakeStoreLookup();
	const sheets = new FakeSheetReader();
	const reports = new FakeReportReader();
	const normalizer = new FakeDescriptionNormalizer();
	const erpConnections = new InMemoryErpConnectionRepository();
	const erpProducts = new InMemoryErpProductRepository();
	const erpClient = new FakeErpClient();
	const cipher = new FakeSecretCipher();
	let ids = 0;
	const module = createPromotionsModule({
		uow,
		clock,
		events,
		stores,
		sheets,
		reports,
		normalizer,
		erpConnections,
		erpProducts,
		erpClient,
		cipher,
		newId: () =>
			ids++ === 0
				? GROUP_ID
				: `0190a000-0000-7000-8000-${String(ids).padStart(12, "0")}`,
	});
	return {
		...module,
		uow,
		clock,
		events,
		stores,
		sheets,
		reports,
		normalizer,
		erpConnections,
		erpProducts,
		erpClient,
		cipher,
	};
}

export type TestPromotions = ReturnType<typeof createTestPromotions>;
