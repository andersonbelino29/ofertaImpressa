"use client";

import { CATEGORY_LABELS, PROMOTION_CATEGORIES } from "@offer-hub/promotions";
import { Button } from "@offer-hub/ui/components/button";
import { Input } from "@offer-hub/ui/components/input";
import { Label } from "@offer-hub/ui/components/label";
import {
	NativeSelect,
	NativeSelectOption,
} from "@offer-hub/ui/components/native-select";
import { cn } from "@offer-hub/ui/lib/utils";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { type DraftErrors, type DraftItem, itemError } from "../model/draft";
import type { PromotionCategory } from "../model/types";
import { MoneyInput } from "./money-input";

const GRID =
	"@3xl/main:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)_minmax(0,1fr)_7.5rem_4.5rem_2.25rem]";

/** Labels show on mobile cards; on wide screens the header row names the columns. */
const FIELD_LABEL = "text-muted-foreground text-xs @3xl/main:sr-only";

/**
 * Items of the draft: a table on wide screens, stacked cards on mobile (one
 * DOM, laid out by container queries).
 */
export function ItemsEditor({
	items,
	errors,
	visible,
	onChange,
	onRemove,
	onBlurField,
}: {
	items: DraftItem[];
	errors: DraftErrors;
	/** Paths whose error is shown (touched or after submit). */
	visible: (path: string) => boolean;
	onChange: (index: number, patch: Partial<DraftItem>) => void;
	onRemove: (index: number) => void;
	onBlurField: (path: string) => void;
}) {
	const t = useTranslations("Promotions.editor");
	const id = useId();
	const shown = (index: number, field: Parameters<typeof itemError>[2]) => {
		const path = `items.${index}.${field}`;
		return visible(path) ? itemError(errors, index, field) : undefined;
	};

	if (items.length === 0)
		return (
			<p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground text-sm">
				{t("noItems")}
			</p>
		);

	return (
		<div className="min-w-0">
			<div
				aria-hidden
				className={cn(
					"@3xl/main:grid hidden gap-3 border-b px-3 pb-2 font-medium text-muted-foreground text-xs",
					GRID,
				)}
			>
				<span>{t("columns.original")}</span>
				<span>{t("columns.description")}</span>
				<span>{t("columns.category")}</span>
				<span className="text-right">{t("columns.price")}</span>
				<span>{t("columns.unit")}</span>
				<span />
			</div>
			<ol className="flex flex-col @3xl/main:gap-0 gap-3">
				{items.map((item, index) => {
					const row = `${id}-${item.key}`;
					const descriptionError = shown(index, "description");
					const priceError = shown(index, "priceCents");
					const unitError = shown(index, "unit");
					return (
						<li
							key={item.key}
							aria-label={t("item", { n: index + 1 })}
							className={cn(
								"relative grid grid-cols-2 @3xl/main:items-start gap-3 @3xl/main:rounded-none rounded-xl @3xl/main:border-b @3xl/main:bg-transparent bg-muted/40 p-3 @3xl/main:ring-0 ring-1 ring-foreground/5",
								GRID,
							)}
						>
							<div className="@3xl/main:col-span-1 col-span-2 min-w-0 @3xl/main:pe-0 pe-10">
								<div className="min-w-0">
									<span className={FIELD_LABEL}>{t("columns.original")}</span>
									<p
										className="truncate pt-1.5 font-mono text-muted-foreground text-xs"
										title={item.originalDescription ?? ""}
									>
										{item.sku ? (
											<span className="me-1.5 text-foreground/70">
												{item.sku}
											</span>
										) : null}
										{item.originalDescription || "—"}
									</p>
								</div>
							</div>
							<div className="@3xl/main:col-span-1 col-span-2 grid min-w-0 gap-1">
								<Label htmlFor={`${row}-description`} className={FIELD_LABEL}>
									{t("columns.description")} {index + 1}
								</Label>
								<Input
									id={`${row}-description`}
									value={item.description}
									aria-invalid={descriptionError ? true : undefined}
									onChange={(event) =>
										onChange(index, { description: event.target.value })
									}
									onBlur={() => onBlurField(`items.${index}.description`)}
								/>
								{descriptionError ? (
									<p className="text-destructive text-xs">{descriptionError}</p>
								) : null}
							</div>
							<div className="@3xl/main:col-span-1 col-span-2 grid min-w-0 gap-1">
								<Label htmlFor={`${row}-category`} className={FIELD_LABEL}>
									{t("columns.category")} {index + 1}
								</Label>
								<NativeSelect
									id={`${row}-category`}
									className="w-full"
									value={item.category}
									onChange={(event) =>
										onChange(index, {
											category: event.target.value as PromotionCategory,
										})
									}
								>
									{PROMOTION_CATEGORIES.map((category) => (
										<NativeSelectOption key={category} value={category}>
											{CATEGORY_LABELS[category]}
										</NativeSelectOption>
									))}
								</NativeSelect>
							</div>
							<div className="grid min-w-0 gap-1">
								<Label htmlFor={`${row}-price`} className={FIELD_LABEL}>
									{t("columns.price")} {index + 1}
								</Label>
								<MoneyInput
									id={`${row}-price`}
									value={item.price}
									aria-invalid={priceError ? true : undefined}
									onValueChange={(price) => onChange(index, { price })}
									onBlur={() => onBlurField(`items.${index}.priceCents`)}
								/>
								{priceError ? (
									<p className="text-destructive text-xs">{priceError}</p>
								) : null}
							</div>
							<div className="grid min-w-0 gap-1">
								<Label htmlFor={`${row}-unit`} className={FIELD_LABEL}>
									{t("columns.unit")} {index + 1}
								</Label>
								<Input
									id={`${row}-unit`}
									value={item.unit}
									maxLength={10}
									aria-invalid={unitError ? true : undefined}
									className="uppercase"
									onChange={(event) =>
										onChange(index, { unit: event.target.value.toUpperCase() })
									}
								/>
							</div>
							<div className="@3xl/main:static absolute top-2 right-2 @3xl/main:flex @3xl/main:justify-end">
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									className="text-destructive"
									aria-label={`${t("columns.remove")} ${index + 1}`}
									title={t("columns.remove")}
									onClick={() => onRemove(index)}
								>
									<Trash2 />
								</Button>
							</div>
						</li>
					);
				})}
			</ol>
		</div>
	);
}
