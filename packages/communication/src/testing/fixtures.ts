import { FakeTextModel } from "@offer-hub/ai/testing";
import type { Database } from "@offer-hub/db";
import { FixedClock, RecordingEventPublisher } from "@offer-hub/kernel/testing";
import type { CommunicationEvents, UnitOfWork } from "../core/ports";
import {
	hashWebhookToken,
	type WhatsappConnection,
} from "../core/whatsapp/whatsapp-connection";
import type { WhatsappTemplate } from "../core/whatsapp/whatsapp-template";
import { createUnitOfWork } from "../infra/unit-of-work";
import { createCommunicationModule } from "../module";
import {
	FakeContactDirectory,
	FakeMessageChannel,
	FakeStoreLookup,
	FakeWhatsappGateway,
	InMemoryUnitOfWork,
} from "./in-memory";

export const ORG_A = "0190a000-0000-7000-8000-00000000000a";
export const ORG_B = "0190a000-0000-7000-8000-00000000000b";
export const STORE_A = "0190a000-0000-7000-8000-0000000000a1";
export const STORE_A2 = "0190a000-0000-7000-8000-0000000000a2";
export const STORE_B = "0190a000-0000-7000-8000-0000000000b1";
export const LIST_A = "0190a000-0000-7000-8000-0000000000c1";
export const WHATSAPP_PUBLISHABLE_KEY = "pk_live_test";
export const WHATSAPP_WEBHOOK_BASE_URL = "https://api.example.com";

export const campaignInput = (overrides: Record<string, unknown> = {}) => ({
	name: "Quinta da Carne",
	storeId: STORE_A,
	body: "Olá [NOME]! *Quinta da Carne* no [LOJA] 🥩 Venha conferir!",
	...overrides,
});

/** The whole module on fakes: two stores in ORG_A, one in ORG_B. */
export function createTestCommunication() {
	return withUnitOfWork(new InMemoryUnitOfWork());
}

/**
 * The module on a real database (route tests): Postgres repositories, fake
 * crm/store-network/channel/model. Add stores and contacts for the
 * organizations the test signs up.
 */
export function createTestCommunicationOnDb(db: Database) {
	return withUnitOfWork(createUnitOfWork(db));
}

function withUnitOfWork<U extends UnitOfWork>(uow: U) {
	const clock = new FixedClock("2026-11-10T12:00:00.000Z");
	const events = new RecordingEventPublisher<CommunicationEvents>();
	const contacts = new FakeContactDirectory();
	const stores = new FakeStoreLookup();
	stores.add(ORG_A, "Mercado Centro", STORE_A);
	stores.add(ORG_A, "Mercado Bairro", STORE_A2);
	stores.add(ORG_B, "Outro Mercado", STORE_B);
	const channel = new FakeMessageChannel();
	const gateway = new FakeWhatsappGateway();
	const model = new FakeTextModel();
	const module = createCommunicationModule({
		uow,
		clock,
		events,
		contacts,
		stores,
		channel,
		gateway,
		whatsapp: {
			publishableKey: WHATSAPP_PUBLISHABLE_KEY,
			webhookBaseUrl: WHATSAPP_WEBHOOK_BASE_URL,
		},
		model,
	});
	return {
		...module,
		uow,
		clock,
		events,
		contacts,
		stores,
		channel,
		gateway,
		model,
	};
}

export const WHATSAPP_CONNECTION_ID = "conn-1";
/** The secret of the webhook URL of the connection `connectWhatsapp` creates. */
export const WHATSAPP_WEBHOOK_TOKEN = "secret-token-0123456789";

/** An organization with its number connected (the default for most tests). */
export async function connectWhatsapp(
	t: Pick<TestCommunicationOnDb, "uow" | "clock">,
	organizationId: string = ORG_A,
	overrides: Partial<WhatsappConnection> = {},
): Promise<WhatsappConnection> {
	const now = t.clock.now();
	return t.uow.repos.whatsappConnections.save({
		organizationId,
		mode: "normal",
		status: "connected",
		connectionId: WHATSAPP_CONNECTION_ID,
		phoneNumber: "+5511999990000",
		webhookTokenHash: hashWebhookToken(WHATSAPP_WEBHOOK_TOKEN),
		connectedAt: now,
		createdAt: now,
		updatedAt: now,
		...overrides,
	});
}

/** A template of the organization (approved unless told otherwise). */
export function addTemplate(
	t: Pick<TestCommunicationOnDb, "uow" | "clock">,
	organizationId: string = ORG_A,
	overrides: Partial<Omit<WhatsappTemplate, "id">> = {},
): Promise<WhatsappTemplate> {
	const now = t.clock.now();
	return t.uow.repos.whatsappTemplates.insert({
		organizationId,
		name: "quinta_da_carne",
		language: "pt_BR",
		category: "marketing",
		status: "approved",
		body: "Olá [NOME]! Ofertas no [LOJA].",
		variables: ["name", "store"],
		createdAt: now,
		updatedAt: now,
		...overrides,
	});
}

export type TestCommunication = ReturnType<typeof createTestCommunication>;
export type TestCommunicationOnDb = ReturnType<
	typeof createTestCommunicationOnDb
>;
