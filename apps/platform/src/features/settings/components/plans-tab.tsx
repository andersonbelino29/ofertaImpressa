"use client";

import { PlanOverview } from "@/features/billing/components/plan-overview";

/** Planos: the account's plan and trial (billing). */
export function PlansTab() {
	return (
		<div className="flex flex-col gap-4">
			<PlanOverview />
		</div>
	);
}
