"use client";

import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { useKiosk } from "../api/hooks";
import { KioskForm } from "../components/kiosk-form";
import { emptyKioskForm, kioskToForm } from "../model/kiosk-form";

/** `/kiosks/new` and `/kiosks/[id]/edit`. */
export function KioskFormPage({ kioskId }: { kioskId?: string }) {
	const t = useTranslations("Kiosks.form");
	const permissions = usePermissions();
	const kiosk = useKiosk(kioskId);
	const stores = useStoreOptions();
	const permission = kioskId ? "kiosk:update" : "kiosk:create";

	const header = (
		<PageHeader
			title={kioskId ? t("editTitle") : t("newTitle")}
			description={kioskId ? t("editDescription") : t("newDescription")}
			current={kiosk.data?.name}
		/>
	);

	if (!permissions.isLoading && !permissions.can(permission)) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<ForbiddenState />
			</div>
		);
	}
	if (kioskId && kiosk.isError) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<ScreenError error={kiosk.error} onRetry={() => void kiosk.refetch()} />
			</div>
		);
	}
	const ready = kioskId ? kiosk.data : stores.data;
	return (
		<div className="flex min-w-0 flex-col gap-6">
			{header}
			{ready ? (
				<KioskForm
					kioskId={kioskId}
					code={kiosk.data?.code}
					defaultValues={
						kiosk.data
							? kioskToForm(kiosk.data)
							: emptyKioskForm(
									stores.data?.length === 1 ? stores.data[0]?.id : "",
								)
					}
				/>
			) : (
				<div className="grid @4xl/main:grid-cols-2 gap-6">
					<Skeleton className="h-72 rounded-xl" />
					<Skeleton className="h-72 rounded-xl" />
				</div>
			)}
		</div>
	);
}
