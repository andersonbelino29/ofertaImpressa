"use client";

import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from "@offer-hub/ui/components/avatar";
import { Button } from "@offer-hub/ui/components/button";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { ArrowRight, Plus, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link } from "@/i18n/navigation";
import { SettingsCard } from "./settings-card";

const VISIBLE_STORES = 4;

/** "Suas lojas": up to 4 active stores, with a link to manage them. */
export function StoresCard({ canCreate }: { canCreate: boolean }) {
	const t = useTranslations("Settings.stores");
	const stores = useStoreOptions();
	const items = stores.data ?? [];

	return (
		<SettingsCard
			icon={Store}
			title={t("title")}
			description={t("description", { count: items.length })}
			action={
				<Link
					href="/stores"
					className="inline-flex items-center gap-1 font-medium text-primary text-sm hover:underline"
				>
					{t("manage")}
					<ArrowRight className="size-3.5" />
				</Link>
			}
		>
			{stores.isPending ? (
				<div className="space-y-3">
					{[0, 1, 2].map((row) => (
						<Skeleton key={row} className="h-12 w-full" />
					))}
				</div>
			) : items.length === 0 ? (
				<div className="flex flex-col items-start gap-3 rounded-lg bg-muted/50 p-4 text-sm">
					<p className="text-muted-foreground">{t("empty")}</p>
					{canCreate ? (
						<Button asChild size="sm">
							<Link href="/stores/new">
								<Plus data-icon="inline-start" />
								{t("create")}
							</Link>
						</Button>
					) : null}
				</div>
			) : (
				<ul className="divide-y rounded-lg ring-1 ring-foreground/10">
					{items.slice(0, VISIBLE_STORES).map((store) => {
						const place = [store.city, store.state].filter(Boolean).join(" · ");
						return (
							<li key={store.id} className="flex items-center gap-3 p-3">
								<Avatar className="size-10 rounded-lg ring-1 ring-foreground/10">
									{store.logoUrl ? (
										<AvatarImage
											src={store.logoUrl}
											alt=""
											className="object-contain"
										/>
									) : null}
									<AvatarFallback
										className="rounded-lg font-bold text-sm text-white"
										style={{
											backgroundColor: store.primaryColor ?? "var(--primary)",
										}}
									>
										{store.name.slice(0, 1).toUpperCase()}
									</AvatarFallback>
								</Avatar>
								<div className="min-w-0">
									<h3 className="truncate font-medium text-sm">{store.name}</h3>
									<p className="truncate text-muted-foreground text-xs">
										{place || t("noAddress")}
									</p>
								</div>
							</li>
						);
					})}
					{items.length > VISIBLE_STORES ? (
						<li className="p-3 text-center text-muted-foreground text-xs">
							{t("more", { count: items.length - VISIBLE_STORES })}
						</li>
					) : null}
				</ul>
			)}
		</SettingsCard>
	);
}
