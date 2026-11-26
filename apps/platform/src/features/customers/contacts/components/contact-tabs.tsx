"use client";

import { CONTACT_TABS, type ContactTab } from "@offer-hub/crm";
import { cn } from "@offer-hub/ui/lib/utils";
import { ListChecks } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { ContactsSummary } from "../model/types";

/** Todos · Novos · Ativos · Inativos (with counts) + the Listas link. */
export function ContactTabs({
	value,
	onChange,
	counts,
	listsCount,
}: {
	value: ContactTab;
	onChange: (tab: ContactTab) => void;
	counts?: ContactsSummary["tabs"];
	listsCount?: number;
}) {
	const t = useTranslations("Contacts.tabs");
	const item =
		"relative inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-lg px-3 font-semibold text-sm transition-colors";
	return (
		<div
			role="tablist"
			aria-label={t("label")}
			className="-mx-1 flex min-w-0 items-center gap-1 overflow-x-auto px-1 pb-1"
		>
			{CONTACT_TABS.map((tab) => {
				const active = tab === value;
				return (
					<button
						key={tab}
						type="button"
						role="tab"
						aria-selected={active}
						onClick={() => onChange(tab)}
						className={cn(
							item,
							active
								? "bg-primary/10 text-primary after:absolute after:inset-x-2 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-primary"
								: "text-muted-foreground hover:bg-muted hover:text-foreground",
						)}
					>
						{t(tab, { count: counts?.[tab] ?? 0 })}
					</button>
				);
			})}
			<span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />
			<Link
				href="/contact-lists"
				className={cn(
					item,
					"gap-1.5 text-muted-foreground hover:bg-muted hover:text-foreground",
				)}
			>
				<ListChecks className="size-4" />
				{t("lists", { count: listsCount ?? 0 })}
			</Link>
		</div>
	);
}
