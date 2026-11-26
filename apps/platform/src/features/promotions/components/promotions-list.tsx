"use client";

import { Button } from "@offer-hub/ui/components/button";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { Input } from "@offer-hub/ui/components/input";
import {
	NativeSelect,
	NativeSelectOption,
} from "@offer-hub/ui/components/native-select";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@offer-hub/ui/components/tabs";
import type { UseQueryResult } from "@tanstack/react-query";
import {
	ChevronLeft,
	ChevronRight,
	RefreshCw,
	SearchIcon,
	Tag,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useDebouncedSearch } from "@/features/shell/list/use-debounced-search";
import type { ListState } from "@/features/shell/list/use-list-state";
import { ALL_STORES } from "@/features/shell/stores/store-options";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useApprovePromotion, useDisablePromotion } from "../api/hooks";
import { PROMOTION_SORTS, type PromotionListParams } from "../model/filters";
import {
	isPromotionStatus,
	PROMOTION_STATUSES,
	TAB_LABELS,
} from "../model/labels";
import type { Page, PromotionListItem } from "../model/types";
import { DeletePromotionDialog } from "./delete-promotion-dialog";
import { PromotionCard } from "./promotion-card";
import { ReactivateDialog } from "./reactivate-dialog";

/** "Promoções publicadas": tabs, filters and the cards of the current tab. */
export function PromotionsList({
	list,
	result,
	canUpdate,
	canDelete,
}: {
	list: ListState<PromotionListParams>;
	result: UseQueryResult<Page<PromotionListItem>>;
	canUpdate: boolean;
	canDelete: boolean;
}) {
	const t = useTranslations("Promotions.list");
	const toasts = useTranslations("Promotions.toasts");
	const showError = useApiErrorToast();
	const disable = useDisablePromotion();
	const approve = useApprovePromotion();
	const [enabling, setEnabling] = useState<PromotionListItem | null>(null);
	const [deleting, setDeleting] = useState<PromotionListItem | null>(null);
	const { params, setFilters } = list;
	const commitSearch = useCallback(
		(search: string) => setFilters({ search }),
		[setFilters],
	);
	const [search, setSearch] = useDebouncedSearch(params.search, commitSearch);
	const filtered = params.search !== "" || params.store !== ALL_STORES;
	const items = result.data?.items ?? [];

	const onDisable = (promotion: PromotionListItem) =>
		disable.mutate(promotion.id, {
			onSuccess: () => toast.success(toasts("disabled")),
			onError: showError,
		});
	const onApprove = (promotion: PromotionListItem) =>
		approve.mutate(promotion.id, {
			onSuccess: (result) => toast.success(result.message),
			onError: showError,
		});

	return (
		<section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
			<ReactivateDialog
				promotion={enabling}
				onOpenChange={(open) => !open && setEnabling(null)}
			/>
			<DeletePromotionDialog
				promotion={deleting}
				onOpenChange={(open) => !open && setDeleting(null)}
			/>
			<div className="flex min-w-0 @3xl/main:flex-row flex-col @3xl/main:items-start @3xl/main:justify-between gap-3">
				<div className="min-w-0">
					<h2 className="font-heading text-lg tracking-tight">
						{t("published")}
					</h2>
					<p className="text-muted-foreground text-xs">{t("publishedHint")}</p>
				</div>
				<Tabs
					value={params.tab}
					onValueChange={(value) => {
						if (isPromotionStatus(value)) setFilters({ tab: value });
					}}
				>
					<TabsList className="h-9 @3xl/main:w-auto w-full">
						{PROMOTION_STATUSES.map((status) => (
							<TabsTrigger
								key={status}
								value={status}
								className="px-3 font-semibold text-xs tracking-wide data-active:bg-primary data-active:text-primary-foreground"
							>
								{TAB_LABELS[status]}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>
			</div>

			<div className="flex min-w-0 flex-wrap items-center gap-2">
				<div className="relative min-w-0 flex-1 basis-56">
					<SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						type="search"
						aria-label={t("search")}
						placeholder={t("search")}
						value={search}
						onChange={(event) => setSearch(event.target.value)}
						className="h-9 ps-8"
					/>
				</div>
				<StoreSelect
					value={params.store}
					onChange={(store) => setFilters({ store })}
					label={t("store")}
					className="basis-48 sm:w-56"
				/>
				<NativeSelect
					aria-label={t("sort")}
					value={params.sort}
					onChange={(event) => setFilters({ sort: event.target.value })}
					className="basis-40"
				>
					{PROMOTION_SORTS.map((sort) => (
						<NativeSelectOption key={sort} value={sort}>
							{t(`sorts.${sort}`)}
						</NativeSelectOption>
					))}
				</NativeSelect>
			</div>

			{result.isPending ? (
				<ul aria-busy="true" className="flex flex-col gap-3">
					{Array.from({ length: 3 }, (_, i) => (
						<li key={i}>
							<Skeleton className="h-20 w-full rounded-xl" />
						</li>
					))}
				</ul>
			) : items.length === 0 ? (
				<EmptyState
					className="min-h-48"
					icon={<Tag />}
					title={filtered ? t("emptyFiltered") : t("empty")}
					actions={
						filtered ? (
							<Button
								variant="outline"
								onClick={() => setFilters({ search: "", store: ALL_STORES })}
							>
								{t("clearFilters")}
							</Button>
						) : undefined
					}
				/>
			) : (
				<ul
					className={`flex flex-col gap-3 ${result.isFetching ? "opacity-70 transition-opacity" : ""}`}
				>
					{items.map((promotion) => (
						<PromotionCard
							key={promotion.id}
							promotion={promotion}
							canUpdate={canUpdate}
							canDelete={canDelete}
							onApprove={onApprove}
							onDisable={onDisable}
							onEnable={setEnabling}
							onDelete={setDeleting}
						/>
					))}
				</ul>
			)}

			<div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground text-xs">
				<span className="inline-flex items-center gap-1.5">
					<RefreshCw className="size-3.5" />
					{t("refreshHint")}
				</span>
				{list.hasPreviousPage || result.data?.nextCursor ? (
					<div className="flex items-center gap-2">
						<Button
							variant="outline"
							size="sm"
							onClick={list.previous}
							disabled={!list.hasPreviousPage}
						>
							<ChevronLeft />
							{t("previous")}
						</Button>
						<span>{t("page", { page: list.page })}</span>
						<Button
							variant="outline"
							size="sm"
							disabled={!result.data?.nextCursor}
							onClick={() => {
								if (result.data?.nextCursor) list.next(result.data.nextCursor);
							}}
						>
							{t("next")}
							<ChevronRight />
						</Button>
					</div>
				) : null}
			</div>
		</section>
	);
}
