"use client";

import { Button } from "@offer-hub/ui/components/button";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { Info, MonitorSmartphone, Palette, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { ScreenError } from "@/features/shell/states/screen-state";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link } from "@/i18n/navigation";
import { useStoreKiosks } from "../api/hooks";

const STORE_DEFAULT = "default";

/** Path of the runtime in simulation mode for the iframe. */
export function previewSrc(storeId: string, kioskId: string | null) {
	const params = new URLSearchParams({ store: storeId });
	if (kioskId) params.set("kiosk", kioskId);
	return `/kiosk/preview?${params.toString()}`;
}

/** `/kiosks/simulate`: the real runtime in a 9:16 phone frame (simulation mode). */
export function SimulatePage() {
	const t = useTranslations("Kiosks.simulate");
	const { can } = usePermissions();
	const stores = useStoreOptions();
	const [params, setParams] = useQueryStates(
		{
			store: parseAsString.withDefault(""),
			kiosk: parseAsString.withDefault(STORE_DEFAULT),
		},
		{ history: "replace" },
	);
	const storeId = params.store || stores.data?.[0]?.id || "";
	const kiosks = useStoreKiosks(storeId || undefined);
	const kioskId = params.kiosk === STORE_DEFAULT ? null : params.kiosk;
	const [round, setRound] = useState(0);

	const header = (
		<PageHeader
			title={t("title")}
			description={t("description")}
			actions={
				storeId && can("kiosk:update") ? (
					<Button variant="outline" asChild>
						<Link
							href={
								kioskId
									? `/kiosks/${kioskId}/layout`
									: `/kiosks/layout?store=${storeId}`
							}
						>
							<Palette />
							{t("layout")}
						</Link>
					</Button>
				) : undefined
			}
		/>
	);

	if (stores.isError) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<ScreenError
					error={stores.error}
					onRetry={() => void stores.refetch()}
				/>
			</div>
		);
	}
	if (!stores.isPending && !storeId) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<EmptyState
					icon={<MonitorSmartphone />}
					title={t("noStore")}
					description={t("noStoreDescription")}
				/>
			</div>
		);
	}

	return (
		<div className="flex min-w-0 flex-col gap-6">
			{header}
			<div className="grid min-w-0 @4xl/main:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-6">
				<section className="flex h-fit min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
					<div className="grid gap-2">
						<span className="text-muted-foreground text-sm">{t("store")}</span>
						<StoreSelect
							value={storeId}
							onChange={(store) =>
								void setParams({ store, kiosk: STORE_DEFAULT })
							}
							allowAll={false}
							label={t("store")}
							className="sm:w-full"
						/>
					</div>
					<div className="grid gap-2">
						<span className="text-muted-foreground text-sm">{t("kiosk")}</span>
						<Select
							value={params.kiosk}
							onValueChange={(kiosk) => void setParams({ kiosk })}
						>
							<SelectTrigger aria-label={t("kiosk")} className="h-9 w-full">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value={STORE_DEFAULT}>
									{t("storeDefault")}
								</SelectItem>
								{(kiosks.data?.items ?? []).map((kiosk) => (
									<SelectItem key={kiosk.id} value={kiosk.id}>
										{kiosk.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<Button variant="outline" onClick={() => setRound((n) => n + 1)}>
						<RotateCcw />
						{t("restart")}
					</Button>
					<p className="flex items-start gap-2 text-muted-foreground text-xs leading-relaxed">
						<Info className="mt-0.5 size-3.5 shrink-0" />
						{t("hint")}
					</p>
				</section>
				<section className="flex min-w-0 items-center justify-center rounded-xl bg-muted/50 p-4 ring-1 ring-foreground/10 sm:p-8">
					{storeId ? (
						<div className="w-full max-w-[400px] rounded-[2.2rem] bg-[#10271a] p-2.5 shadow-2xl ring-1 ring-black/20">
							<iframe
								key={`${storeId}:${kioskId ?? ""}:${round}`}
								title={t("frameTitle")}
								src={previewSrc(storeId, kioskId)}
								className="block aspect-[9/16] w-full rounded-[1.7rem] bg-black"
							/>
						</div>
					) : (
						<Skeleton className="aspect-[9/16] w-full max-w-[400px] rounded-[2rem]" />
					)}
				</section>
			</div>
		</div>
	);
}
