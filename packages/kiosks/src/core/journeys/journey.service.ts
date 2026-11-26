import {
	DomainError,
	type FieldError,
	localDate,
	parse,
} from "@offer-hub/kernel";
import type { PaperWidth } from "../kiosks/kiosk";
import type {
	Clock,
	ContactRegistrar,
	EventPublisher,
	OfferSource,
	UnitOfWork,
} from "../ports";
import type { RuntimeScope } from "../stations/station.service";
import {
	CONTACT_DATA_INVALID,
	contactDataOf,
	type Journey,
	type JourneyChoice,
	journeyMatches,
	nextPrintStatus,
	type PrintStatus,
} from "./journey";
import { journeyInputSchema, printStatusInputSchema } from "./journey.schemas";

export type JourneyServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	offers: OfferSource;
	contacts: ContactRegistrar;
};

export type RecordedJourney = {
	journeyId: string;
	choice: JourneyChoice;
	newContact: boolean;
	receipt: { html: string; paperWidth: PaperWidth };
};

export const NO_OFFERS = "A loja não possui ofertas vigentes para imprimir.";
export const OFFERS_CHANGED =
	"As ofertas foram atualizadas. Toque novamente para imprimir as ofertas atuais.";
export const JOURNEY_NOT_HERE = "Impressão não encontrada neste Totem.";

function journeyNotFound(id: string) {
	return new DomainError("not_found", JOURNEY_NOT_HERE, {
		details: { entity: "journey", id },
		fix: "Toque novamente em imprimir para começar outra impressão.",
	});
}

function contactErrors(input: {
	name?: string | null;
	whatsapp?: string | null;
	consent?: boolean | null;
}): FieldError[] {
	const errors: FieldError[] = [];
	const name = (input.name ?? "").trim();
	if (name.length < 3 || name.length > 80)
		errors.push({
			path: "name",
			message: CONTACT_DATA_INVALID,
			code: "invalid",
		});
	if (!contactDataOf({ name: "Nome", whatsapp: input.whatsapp, consent: true }))
		errors.push({
			path: "whatsapp",
			message: CONTACT_DATA_INVALID,
			code: "invalid",
		});
	if (input.consent !== true)
		errors.push({
			path: "consent",
			message: CONTACT_DATA_INVALID,
			code: "required",
		});
	return errors;
}

export class JourneyService {
	constructor(private readonly deps: JourneyServiceDeps) {}

	/**
	 * Records the print request and its answer (written once), registers the
	 * contact for `yes` and returns the receipt to print. The device-generated
	 * id makes retries idempotent.
	 */
	async record(scope: RuntimeScope, raw: unknown): Promise<RecordedJourney> {
		const input = parse(journeyInputSchema, raw);
		const contact = input.choice === "yes" ? contactDataOf(input) : null;
		if (input.choice === "yes" && !contact) {
			throw DomainError.invalidInput(
				contactErrors(input),
				CONTACT_DATA_INVALID,
			);
		}

		const { organizationId, store, kiosk, origin } = scope;
		const target = { storeId: store.id, kioskId: kiosk?.id ?? null, origin };
		const repos = this.deps.uow.repos;
		const existing = await repos.journeys.findById(organizationId, input.id);
		if (existing && !journeyMatches(existing, target))
			throw journeyNotFound(input.id);

		const now = this.deps.clock.now();
		const paperWidth: PaperWidth = kiosk?.paperWidth ?? 80;
		const offers = await this.deps.offers.printableOffers(
			organizationId,
			store.id,
			localDate(now, store.timezone),
			paperWidth,
		);
		if (offers.items.length === 0) {
			throw DomainError.conflict(NO_OFFERS, {
				reason: "no_offers",
				fix: "Cadastre uma promoção para esta loja no painel administrativo.",
			});
		}
		if (input.fingerprint && input.fingerprint !== offers.fingerprint) {
			throw new DomainError("offers_changed", OFFERS_CHANGED, {
				status: 409,
				fix: "Volte ao início e toque novamente para imprimir.",
				details: { fingerprint: offers.fingerprint },
			});
		}
		const receipt = { html: offers.receiptHtml, paperWidth };
		const answered = (journey: Journey): RecordedJourney => ({
			journeyId: journey.id,
			choice: journey.choice ?? input.choice,
			newContact: journey.newContact,
			receipt,
		});
		if (existing?.choice) return answered(existing);

		let choice: JourneyChoice = input.choice;
		let contactId: string | null = null;
		let newContact = false;
		if (contact) {
			const registered = await this.deps.contacts.registerFromKiosk(
				organizationId,
				{
					storeId: store.id,
					name: contact.name,
					whatsapp: contact.whatsapp,
					consent: true,
					source: origin === "simulation" ? "simulation" : "kiosk",
				},
			);
			contactId = registered.contactId;
			newContact = registered.created;
			if (!registered.created) choice = "registered";
		}
		const answer = { choice, answeredAt: now, contactId, newContact };

		const saved = await this.deps.uow.run(async (tx) => {
			if (existing) {
				return {
					journey: await tx.journeys.update(organizationId, input.id, answer),
					inserted: false,
				};
			}
			return {
				journey: await tx.journeys.insert({
					id: input.id,
					organizationId,
					...target,
					requestedAt: now,
					...answer,
					categories: offers.categories,
					printStatus: null,
					printStatusAt: null,
				}),
				inserted: true,
			};
		});

		const ids = { journeyId: input.id, ...target };
		if (saved.inserted)
			await this.deps.events.publish("journey.recorded", organizationId, ids);
		await this.deps.events.publish("journey.answered", organizationId, {
			...ids,
			choice,
			contactId,
			newContact,
		});
		return answered(saved.journey);
	}

	/** What the printer said; once `submitted` it never goes back. */
	async reportPrintStatus(
		scope: RuntimeScope,
		journeyId: string,
		raw: unknown,
	): Promise<{ journeyId: string; printStatus: PrintStatus }> {
		const { status } = parse(printStatusInputSchema, raw);
		const { organizationId, store, kiosk, origin } = scope;
		const journey = await this.deps.uow.repos.journeys.findById(
			organizationId,
			journeyId,
		);
		if (
			!journey ||
			!journeyMatches(journey, {
				storeId: store.id,
				kioskId: kiosk?.id ?? null,
				origin,
			})
		)
			throw journeyNotFound(journeyId);
		const next = nextPrintStatus(journey.printStatus, status);
		if (next !== journey.printStatus) {
			await this.deps.uow.run((tx) =>
				tx.journeys.update(organizationId, journeyId, {
					printStatus: next,
					printStatusAt: this.deps.clock.now(),
				}),
			);
		}
		return { journeyId, printStatus: next };
	}
}
