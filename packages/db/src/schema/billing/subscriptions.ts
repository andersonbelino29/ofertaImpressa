import { pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { subscriptionPlanEnum, subscriptionStatusEnum } from "./enums";

/** The account's plan: created on first access, starting the free trial. */
export const subscriptions = pgTable("subscriptions", {
	organizationId: uuid("organization_id").primaryKey(),
	plan: subscriptionPlanEnum("plan").notNull().default("trial"),
	status: subscriptionStatusEnum("status").notNull().default("trialing"),
	trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
	createdAt: timestamp("created_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
});
