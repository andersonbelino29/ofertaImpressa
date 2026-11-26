"use client";

import { Button } from "@offer-hub/ui/components/button";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { ArrowLeft, Palette } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryState } from "nuqs";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link } from "@/i18n/navigation";
import { useKiosk } from "../api/hooks";
import { KioskLayoutEditor } from "../layout/components/layout-editor";

function BackButton() {
	const t = useTranslations("Kiosks.layout");
	return (
		<Button variant="ghost" asChild>
			<Link href="/kiosks">
				<ArrowLeft />
				{t("back")}
			</Link>
		</Button>
	);
}

/** `/kiosks/layout`: the store default layout (simulation and kiosks without their own). */
export function StoreLayoutPage() {
	const t = useTranslations("Kiosks.layout");
	const permissions = usePermissions();
	const stores = useStoreOptions();
	const [selected, setSelected] = useQueryState(
		"store",
		parseAsString.withDefault(""),
	);
	const storeId = selected || stores.data?.[0]?.id || "";

	const header = (
		<PageHeader
			title={t("storeTitle")}
			description={t("storeDescription")}
			actions={
				<>
					<BackButton />
					{(stores.data?.length ?? 0) > 0 ? (
						<StoreSelect
							value={storeId}
							onChange={(value) => void setSelected(value)}
							allowAll={false}
						/>
					) : null}
				</>
			}
		/>
	);

	if (!permissions.isLoading && !permissions.can("kiosk:update")) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<ForbiddenState />
			</div>
		);
	}
	return (
		<div className="flex min-w-0 flex-col gap-6">
			{header}
			{stores.isError ? (
				<ScreenError
					error={stores.error}
					onRetry={() => void stores.refetch()}
				/>
			) : stores.isPending ? (
				<Skeleton className="h-[520px] rounded-xl" />
			) : storeId ? (
				<KioskLayoutEditor storeId={storeId} />
			) : (
				<EmptyState icon={<Palette />} title={t("noStore")} />
			)}
		</div>
	);
}

/** `/kiosks/[id]/layout`: personalization of one device. */
export function KioskLayoutPage({ kioskId }: { kioskId: string }) {
	const t = useTranslations("Kiosks.layout");
	const permissions = usePermissions();
	const kiosk = useKiosk(kioskId);

	const header = (
		<PageHeader
			title={t("kioskTitle")}
			description={
				kiosk.data
					? `${kiosk.data.name} · ${t("kioskDescription")}`
					: t("kioskDescription")
			}
			current={kiosk.data?.name}
			actions={<BackButton />}
		/>
	);

	if (!permissions.isLoading && !permissions.can("kiosk:update")) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<ForbiddenState />
			</div>
		);
	}
	return (
		<div className="flex min-w-0 flex-col gap-6">
			{header}
			{kiosk.isError ? (
				<ScreenError error={kiosk.error} onRetry={() => void kiosk.refetch()} />
			) : kiosk.data ? (
				<KioskLayoutEditor
					storeId={kiosk.data.storeId}
					kioskId={kiosk.data.id}
				/>
			) : (
				<Skeleton className="h-[520px] rounded-xl" />
			)}
		</div>
	);
}
