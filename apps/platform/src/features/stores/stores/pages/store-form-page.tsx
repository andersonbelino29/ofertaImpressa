"use client";

import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import {
	ForbiddenState,
	ScreenError,
} from "@/features/shell/states/screen-state";
import { useCompanyOptions } from "../../companies/api/hooks";
import { useStore } from "../api/hooks";
import { StoreForm } from "../components/store-form";
import { emptyStoreForm, storeToForm } from "../model/store-form";

/** `/stores/new` and `/stores/[id]/edit`. */
export function StoreFormPage({ storeId }: { storeId?: string }) {
	const t = useTranslations("Stores.form");
	const permissions = usePermissions();
	const store = useStore(storeId);
	const companies = useCompanyOptions();
	const permission = storeId ? "store:update" : "store:create";

	const header = (
		<PageHeader
			title={storeId ? t("editTitle") : t("newTitle")}
			description={storeId ? t("editDescription") : t("newDescription")}
			current={store.data?.name}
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
	const error = (storeId ? store.error : null) ?? companies.error;
	if (error) {
		return (
			<div className="flex flex-col gap-6">
				{header}
				<ScreenError
					error={error}
					onRetry={() => {
						void store.refetch();
						void companies.refetch();
					}}
				/>
			</div>
		);
	}
	const ready = companies.data && (!storeId || store.data);
	const options = companies.data ?? [];
	// an inactive company stays selectable on the store that already uses it
	const current = store.data;
	const withCurrent =
		current && !options.some((c) => c.id === current.companyId)
			? [
					...options,
					{
						id: current.companyId,
						tradeName: current.companyName ?? current.companyId,
						legalName: "",
					},
				]
			: options;

	return (
		<div className="flex min-w-0 flex-col gap-6">
			{header}
			{ready ? (
				<StoreForm
					storeId={storeId}
					companies={withCurrent}
					defaultValues={
						current
							? storeToForm(current)
							: emptyStoreForm(options.length === 1 ? options[0]?.id : "")
					}
				/>
			) : (
				<div className="grid @5xl/main:grid-cols-[minmax(0,1fr)_20rem] gap-6">
					<div className="grid gap-6">
						<Skeleton className="h-64 rounded-xl" />
						<Skeleton className="h-40 rounded-xl" />
					</div>
					<Skeleton className="h-96 rounded-xl" />
				</div>
			)}
		</div>
	);
}
