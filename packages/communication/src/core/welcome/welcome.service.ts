import { DomainError, parse } from "@offer-hub/kernel";
import type { CopywritingService } from "../copywriting/copywriting.service";
import type {
	Clock,
	EventPublisher,
	StoreLookup,
	StoreRef,
	UnitOfWork,
} from "../ports";
import {
	renderMessage,
	type WelcomeMessageView,
	welcomeView,
} from "./welcome-message";
import { welcomeMessageInputSchema } from "./welcome-message.schemas";

export type WelcomeServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	stores: StoreLookup;
	copywriting: CopywritingService;
};

/** Mensagem de boas-vindas per store (not sent while there is no real channel). */
export class WelcomeService {
	constructor(private readonly deps: WelcomeServiceDeps) {}

	/** The saved text, or the default one (`isDefault: true`). */
	async get(
		organizationId: string,
		storeId: string,
	): Promise<WelcomeMessageView> {
		await this.store(organizationId, storeId);
		const saved = await this.deps.uow.repos.welcome.find(
			organizationId,
			storeId,
		);
		return welcomeView(storeId, saved);
	}

	async save(
		organizationId: string,
		storeId: string,
		raw: unknown,
	): Promise<WelcomeMessageView> {
		const { body } = parse(welcomeMessageInputSchema, raw);
		await this.store(organizationId, storeId);
		const saved = await this.deps.uow.run((repos) =>
			repos.welcome.save({
				organizationId,
				storeId,
				body,
				updatedAt: this.deps.clock.now(),
			}),
		);
		await this.deps.events.publish("welcome_message.updated", organizationId, {
			storeId,
		});
		return welcomeView(storeId, saved);
	}

	/** The store's welcome text for a contact, placeholders replaced. */
	async renderFor(
		organizationId: string,
		storeId: string,
		contactName: string,
	): Promise<string> {
		const store = await this.store(organizationId, storeId);
		const { body } = welcomeView(
			storeId,
			await this.deps.uow.repos.welcome.find(organizationId, storeId),
		);
		return renderMessage(body, { name: contactName, storeName: store.name });
	}

	/** AI rewrite that keeps `[NOME]` and `[LOJA]` (502 when the model drops one). */
	improve(raw: unknown): Promise<{ body: string }> {
		return this.deps.copywriting.improveWelcome(raw);
	}

	private async store(
		organizationId: string,
		storeId: string,
	): Promise<StoreRef> {
		const store = await this.deps.stores.findStore(organizationId, storeId);
		if (!store)
			throw DomainError.notFound(
				"store",
				storeId,
				"Escolha uma loja da sua conta.",
			);
		return store;
	}
}
