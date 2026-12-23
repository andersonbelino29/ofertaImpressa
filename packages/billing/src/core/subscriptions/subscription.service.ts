import { DomainError } from "@offer-hub/kernel";
import type { Clock, EventPublisher, UnitOfWork } from "../ports";
import {
	type AccountView,
	accountView,
	hasAccess,
	type Subscription,
	type SubscriptionPatch,
	startTrial,
} from "./subscription";

export type SubscriptionServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	/** Free trial length in days (`TRIAL_DAYS`). */
	trialDays: number;
};

const DAY_MS = 86_400_000;

export class SubscriptionService {
	constructor(private readonly deps: SubscriptionServiceDeps) {}

	/** The organization's subscription, starting the free trial on first access. */
	async ensure(organizationId: string): Promise<Subscription> {
		const existing =
			await this.deps.uow.repos.subscriptions.find(organizationId);
		if (existing) return existing;
		const { subscription, created } = await this.deps.uow.run((repos) =>
			repos.subscriptions.insertIfAbsent(
				startTrial(organizationId, this.deps.clock.now(), this.deps.trialDays),
			),
		);
		if (created)
			await this.deps.events.publish(
				"subscription.trial_started",
				organizationId,
				{
					plan: subscription.plan,
					trialEndsAt: subscription.trialEndsAt?.toISOString() ?? null,
				},
			);
		return subscription;
	}

	/** `GET /v1/account`: effective status, plan, trial end and access. */
	async account(organizationId: string): Promise<AccountView> {
		const subscription = await this.ensure(organizationId);
		return accountView(
			subscription,
			this.deps.clock.now(),
			this.deps.trialDays,
		);
	}

	async hasAccess(organizationId: string): Promise<boolean> {
		return hasAccess(await this.ensure(organizationId), this.deps.clock.now());
	}

	/** Ops: every stored subscription. */
	async list(): Promise<Subscription[]> {
		return this.deps.uow.repos.subscriptions.list();
	}

	/**
	 * Ops: change plan/status/`trialEndsAt`. Creating a missing row starts a
	 * trial first so patches always have a base.
	 */
	async patch(
		organizationId: string,
		patch: SubscriptionPatch,
	): Promise<Subscription> {
		const now = this.deps.clock.now();
		const current = await this.ensure(organizationId);
		const next: Subscription = {
			...current,
			...patch,
			updatedAt: now,
		};
		return this.deps.uow.run((repos) => repos.subscriptions.save(next));
	}

	/**
	 * Ops: reopen or lengthen the free trial. `days` from now (or from the
	 * later of now and the current end when already trialing in the future).
	 */
	async extendTrial(
		organizationId: string,
		days: number,
	): Promise<Subscription> {
		if (!Number.isFinite(days) || days < 1 || days > 3650) {
			throw new DomainError("invalid_input", "Informe entre 1 e 3650 dias.", {
				status: 400,
				fix: "Use um número de dias entre 1 e 3650.",
			});
		}
		const now = this.deps.clock.now();
		const current = await this.ensure(organizationId);
		const base =
			current.status === "trialing" &&
			current.trialEndsAt &&
			current.trialEndsAt > now
				? current.trialEndsAt
				: now;
		return this.patch(organizationId, {
			plan: "trial",
			status: "trialing",
			trialEndsAt: new Date(base.getTime() + days * DAY_MS),
		});
	}
}
