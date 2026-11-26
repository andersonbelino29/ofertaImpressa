import { describe, expect, it } from "bun:test";
import { FixedClock, RecordingEventPublisher } from "@offer-hub/kernel/testing";
import { createPromotionsModule } from "./module";
import {
	FakeDescriptionNormalizer,
	FakeErpClient,
	FakeReportReader,
	FakeSecretCipher,
	FakeSheetReader,
	FakeStoreLookup,
	InMemoryErpConnectionRepository,
	InMemoryErpProductRepository,
	InMemoryUnitOfWork,
	NOW,
	ORG_A,
	publishInput,
} from "./testing";

describe("createPromotionsModule", () => {
	it("generates a uuid group id by default", async () => {
		const stores = new FakeStoreLookup();
		const store = stores.add(ORG_A);
		const module = createPromotionsModule({
			uow: new InMemoryUnitOfWork(),
			clock: new FixedClock(NOW),
			events: new RecordingEventPublisher(),
			stores,
			sheets: new FakeSheetReader(),
			reports: new FakeReportReader(),
			normalizer: new FakeDescriptionNormalizer(),
			erpConnections: new InMemoryErpConnectionRepository(),
			erpProducts: new InMemoryErpProductRepository(),
			erpClient: new FakeErpClient(),
			cipher: new FakeSecretCipher(),
		});
		const { promotions } = await module.promotions.publish(
			ORG_A,
			publishInput([store.id]),
		);
		expect(promotions[0]?.groupId).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
		);
	});
});
