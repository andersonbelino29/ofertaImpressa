"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Input } from "@offer-hub/ui/components/input";
import { Label } from "@offer-hub/ui/components/label";
import { cn } from "@offer-hub/ui/lib/utils";
import { AlertCircle, ListPlus, Plus, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";
import { StoreMultiPicker } from "@/features/shell/stores/store-multi-picker";
import { pickerSummary } from "@/features/shell/stores/store-options";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import {
	type Draft,
	type DraftItem,
	HEADER_MESSAGE,
	hasHeaderErrors,
	manualItem,
	manualItems,
	validateDraft,
	validateHeader,
} from "../model/draft";
import { formatVigencia } from "../model/format";
import type { PromotionSource } from "../model/types";
import { ItemsEditor } from "./items-editor";

export type EditorMode = PromotionSource | "edit";

const EDIT_STORES_MESSAGE = "Selecione pelo menos uma loja.";
const EDIT_HEADER_MESSAGE = "Confira nome e vigência da oferta.";

/**
 * The promotion form shared by "Incluir manualmente", the imports and
 * "Editar": stores, name, vigência and the item list. Validates with the
 * server's rules and hands a valid draft to `onSubmit`.
 */
export function PromotionEditor({
	mode,
	title,
	initial,
	submitLabel,
	submittingLabel,
	pending = false,
	serverErrors = {},
	onSubmit,
	onCancel,
	aside,
}: {
	mode: EditorMode;
	title?: string;
	initial: Draft;
	submitLabel: string;
	submittingLabel: string;
	pending?: boolean;
	/** Field errors of the last failed save (`name`, `items.0.priceCents`…). */
	serverErrors?: Record<string, string>;
	onSubmit: (draft: Draft) => void;
	onCancel: () => void;
	/** Shown between the header fields and the items (status lines, hints). */
	aside?: ReactNode;
}) {
	const t = useTranslations("Promotions.editor");
	const id = useId();
	const stores = useStoreOptions();
	const [draft, setDraft] = useState<Draft>(initial);
	const [rows, setRows] = useState("1");
	const [attempted, setAttempted] = useState(false);
	const [touched, setTouched] = useState<Set<string>>(new Set());
	const [headerMessage, setHeaderMessage] = useState<string | null>(null);

	const source: PromotionSource = mode === "edit" ? "manual" : mode;
	const errors = { ...validateDraft(draft, source), ...serverErrors };
	const visible = (path: string) =>
		attempted || touched.has(path) || path in serverErrors;
	const fieldError = (path: string) =>
		visible(path) ? errors[path] : undefined;
	const touch = (path: string) =>
		setTouched((current) => new Set(current).add(path));
	const update = (patch: Partial<Draft>) => {
		setDraft((current) => ({ ...current, ...patch }));
		setHeaderMessage(null);
	};
	const updateItem = (index: number, patch: Partial<DraftItem>) =>
		setDraft((current) => ({
			...current,
			items: current.items.map((item, i) =>
				i === index ? { ...item, ...patch } : item,
			),
		}));

	const headerMessageOf = (found: Record<string, string>) => {
		if (mode !== "edit") return HEADER_MESSAGE;
		return found.storeIds ? EDIT_STORES_MESSAGE : EDIT_HEADER_MESSAGE;
	};

	const createRows = () => {
		const headerErrors = validateHeader(draft);
		setAttempted(true);
		if (hasHeaderErrors(headerErrors)) {
			setHeaderMessage(HEADER_MESSAGE);
			return;
		}
		setAttempted(false);
		update({ items: manualItems(rows) });
	};

	const submit = () => {
		setAttempted(true);
		const found = validateDraft(draft, source);
		if (hasHeaderErrors(found)) {
			setHeaderMessage(headerMessageOf(found));
			return;
		}
		if (Object.keys(found).length > 0) return;
		onSubmit(draft);
	};

	const needsRows = mode === "manual" && draft.items.length === 0;
	const storeOptions = stores.data ?? [];
	const storesText =
		draft.storeIds.length === 0
			? t("noStores")
			: draft.storeIds.length === storeOptions.length && storeOptions.length > 1
				? t("allStores")
				: pickerSummary(draft.storeIds, storeOptions);

	return (
		<form
			noValidate
			className="flex min-w-0 flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault();
				if (needsRows) createRows();
				else submit();
			}}
		>
			<section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
				{title ? (
					<h2 className="font-heading text-lg tracking-tight">{title}</h2>
				) : null}
				<div className="grid min-w-0 @3xl/main:grid-cols-[1.2fr_2fr_1fr_1fr] gap-4">
					<div className="grid min-w-0 gap-1.5">
						<Label>
							{mode === "edit" ? t("replicateStores") : t("stores")}
						</Label>
						<StoreMultiPicker
							value={draft.storeIds}
							onChange={(storeIds) => {
								update({ storeIds });
								touch("storeIds");
							}}
							invalid={Boolean(fieldError("storeIds"))}
							label={mode === "edit" ? t("replicateStores") : t("stores")}
						/>
					</div>
					<div className="grid min-w-0 gap-1.5">
						<Label htmlFor={`${id}-name`}>{t("name")}</Label>
						<Input
							id={`${id}-name`}
							value={draft.name}
							placeholder={t("namePlaceholder")}
							maxLength={120}
							aria-invalid={fieldError("name") ? true : undefined}
							onChange={(event) => update({ name: event.target.value })}
							onBlur={() => touch("name")}
						/>
						{fieldError("name") ? (
							<p className="text-destructive text-xs">{fieldError("name")}</p>
						) : null}
					</div>
					<div className="grid min-w-0 gap-1.5">
						<Label htmlFor={`${id}-start`}>{t("startsOn")}</Label>
						<Input
							id={`${id}-start`}
							type="date"
							value={draft.startsOn}
							aria-invalid={fieldError("startsOn") ? true : undefined}
							onChange={(event) => update({ startsOn: event.target.value })}
							onBlur={() => touch("startsOn")}
						/>
					</div>
					<div className="grid min-w-0 gap-1.5">
						<Label htmlFor={`${id}-end`}>{t("endsOn")}</Label>
						<Input
							id={`${id}-end`}
							type="date"
							min={draft.startsOn || undefined}
							value={draft.endsOn}
							aria-invalid={fieldError("endsOn") ? true : undefined}
							onChange={(event) => update({ endsOn: event.target.value })}
							onBlur={() => touch("endsOn")}
						/>
						{fieldError("endsOn") && draft.endsOn ? (
							<p className="text-destructive text-xs">{fieldError("endsOn")}</p>
						) : null}
					</div>
				</div>
				{mode === "edit" ? (
					<p className="text-muted-foreground text-xs">{t("replicaHint")}</p>
				) : null}
				{needsRows ? (
					<div className="flex @xl/main:flex-row flex-col @xl/main:items-end @xl/main:justify-between gap-3">
						<div className="grid w-full max-w-56 gap-1.5">
							<Label htmlFor={`${id}-rows`}>{t("rows")}</Label>
							<Input
								id={`${id}-rows`}
								type="number"
								min={1}
								max={99}
								value={rows}
								onChange={(event) => setRows(event.target.value)}
							/>
						</div>
						<div className="flex flex-wrap justify-end gap-2">
							<Button type="button" variant="outline" onClick={onCancel}>
								{t("cancel")}
							</Button>
							<Button type="submit">
								<ListPlus data-icon="inline-start" />
								{t("createRows")}
							</Button>
						</div>
					</div>
				) : null}
				{headerMessage ? (
					<p
						role="alert"
						className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-destructive text-sm"
					>
						<AlertCircle className="size-4 shrink-0" />
						{headerMessage}
					</p>
				) : null}
			</section>

			{aside}

			{needsRows ? null : (
				<section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
					<div className="flex min-w-0 @3xl/main:flex-row flex-col @3xl/main:items-center @3xl/main:justify-between gap-3">
						<div className="min-w-0">
							<h3 className="truncate font-semibold text-base">
								{draft.name.trim() || t("itemsTitle")}
							</h3>
							<p className="text-muted-foreground text-xs">
								{t("summary", {
									stores: storesText,
									vigencia:
										draft.startsOn && draft.endsOn
											? formatVigencia(draft.startsOn, draft.endsOn)
											: t("noVigencia"),
									count: draft.items.length,
								})}
							</p>
						</div>
						<div className="flex flex-wrap gap-2">
							<Button
								type="button"
								variant="outline"
								className="border-primary text-primary"
								onClick={() =>
									setDraft((current) => ({
										...current,
										items: [...current.items, manualItem()],
									}))
								}
							>
								<Plus data-icon="inline-start" />
								{t("insertItem")}
							</Button>
							<Button
								type="button"
								variant="ghost"
								onClick={onCancel}
								disabled={pending}
							>
								{t("cancel")}
							</Button>
							<Button
								type="submit"
								disabled={pending}
								className={cn(pending && "opacity-80")}
							>
								<Send data-icon="inline-start" />
								{pending ? submittingLabel : submitLabel}
							</Button>
						</div>
					</div>
					{attempted && errors.items ? (
						<p role="alert" className="text-destructive text-sm">
							{errors.items}
						</p>
					) : null}
					<ItemsEditor
						items={draft.items}
						errors={errors}
						visible={visible}
						onChange={updateItem}
						onRemove={(index) =>
							setDraft((current) => ({
								...current,
								items: current.items.filter((_, i) => i !== index),
							}))
						}
						onBlurField={touch}
					/>
				</section>
			)}
		</form>
	);
}
