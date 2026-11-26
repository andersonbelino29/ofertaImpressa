"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Checkbox } from "@offer-hub/ui/components/checkbox";
import { Label } from "@offer-hub/ui/components/label";
import {
	CalendarRange,
	FileText,
	Package,
	RotateCcw,
	Send,
	Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { ForbiddenState } from "@/features/shell/states/screen-state";
import { StoreMultiPicker } from "@/features/shell/stores/store-multi-picker";
import { useImportReport, usePublishPromotion } from "../api/hooks";
import { FilePicker } from "../components/file-picker";
import { ProcessingOverlay } from "../components/processing-overlay";
import { PromotionEditor } from "../components/promotion-editor";
import { StatusLine } from "../components/status-line";
import { usePublishDraft } from "../components/use-publish-draft";
import {
	type Draft,
	draftItemsFrom,
	toItemInputs,
	validateDraft,
} from "../model/draft";
import { formatVigencia } from "../model/format";
import type { ImportStatus } from "../model/import-status";
import { messageOf } from "../model/problem";
import {
	identifiedMessage,
	publishedBatchMessage,
	type ReportEntry,
	reportEntries,
} from "../model/report";

const entryDraft = (entry: ReportEntry, storeIds: string[]): Draft => ({
	storeIds,
	name: entry.name,
	startsOn: entry.startsOn,
	endsOn: entry.endsOn,
	items: draftItemsFrom(entry.items),
});

export function ImportReportPage() {
	const t = useTranslations("Promotions");
	const tr = useTranslations("Promotions.report");
	const access = usePermissions();
	const upload = useImportReport();
	const publishOne = usePublishPromotion();
	const [entries, setEntries] = useState<ReportEntry[] | null>(null);
	const [storeIds, setStoreIds] = useState<string[]>([]);
	const [storesInvalid, setStoresInvalid] = useState(false);
	const [status, setStatus] = useState<ImportStatus | null>(null);
	const [reviewing, setReviewing] = useState<ReportEntry | null>(null);
	const [batchPending, setBatchPending] = useState(false);
	const removeEntry = (key: string) =>
		setEntries((current) => current?.filter((e) => e.key !== key) ?? null);
	const review = usePublishDraft("erp_report", () => {
		if (reviewing) removeEntry(reviewing.key);
		setReviewing(null);
	});

	if (!access.isLoading && !access.can("promotion:create"))
		return <ForbiddenState />;

	const onFile = (file: File) => {
		setStatus({ tone: "progress", text: tr("reading") });
		upload.mutate(file, {
			onSuccess: (result) => {
				setEntries(reportEntries(result.promotions));
				setStatus({
					tone: "success",
					text: identifiedMessage(result.promotions.length),
				});
			},
			onError: (error) =>
				setStatus({
					tone: "error",
					text: tr("error", { message: messageOf(error) }),
				}),
		});
	};

	const publishSelected = async () => {
		const selected = (entries ?? []).filter((e) => e.selected);
		if (storeIds.length === 0) {
			setStoresInvalid(true);
			setStatus({ tone: "error", text: tr("storesRequired") });
			return;
		}
		if (selected.length === 0) {
			setStatus({ tone: "error", text: tr("noneSelected") });
			return;
		}
		const invalid = selected.find(
			(entry) =>
				Object.keys(validateDraft(entryDraft(entry, storeIds), "erp_report"))
					.length > 0,
		);
		if (invalid) {
			setStatus({
				tone: "error",
				text: tr("invalidSelected", { name: invalid.name }),
			});
			return;
		}
		setBatchPending(true);
		let published = 0;
		try {
			for (const entry of selected) {
				await publishOne.mutateAsync({
					storeIds,
					name: entry.name,
					startsOn: entry.startsOn,
					endsOn: entry.endsOn,
					source: "erp_report",
					items: toItemInputs(draftItemsFrom(entry.items)),
				});
				published += 1;
				removeEntry(entry.key);
			}
			const message = publishedBatchMessage(published, storeIds.length);
			toast.success(message);
			setStatus({ tone: "success", text: message });
		} catch (error) {
			setStatus({
				tone: "error",
				text: tr("error", { message: messageOf(error) }),
			});
		} finally {
			setBatchPending(false);
		}
	};

	const overlay = upload.isPending
		? "report"
		: batchPending || review.pending
			? "publishing"
			: null;

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={tr("title")}
				description={tr("description")}
				crumbs={[{ title: t("list.title"), href: "/promotions" }]}
				current={tr("title")}
			/>
			<ProcessingOverlay kind={overlay} />
			{entries === null ? (
				<FilePicker
					icon={FileText}
					label={tr("choose")}
					hint={tr("chooseHint")}
					accept="application/pdf,.pdf"
					disabled={upload.isPending}
					onFile={onFile}
				/>
			) : null}
			{status && !reviewing ? (
				<StatusLine tone={status.tone}>{status.text}</StatusLine>
			) : null}

			{reviewing ? (
				<div className="flex min-w-0 flex-col gap-3">
					<div className="flex justify-end">
						<Button
							variant="outline"
							size="sm"
							onClick={() => setReviewing(null)}
						>
							{tr("backToList")}
						</Button>
					</div>
					<PromotionEditor
						key={reviewing.key}
						mode="erp_report"
						title={t("editor.reviewTitle")}
						initial={entryDraft(reviewing, storeIds)}
						submitLabel={t("editor.publish")}
						submittingLabel={t("editor.publishing")}
						pending={review.pending}
						serverErrors={review.serverErrors}
						onSubmit={review.submit}
						onCancel={() => setReviewing(null)}
					/>
				</div>
			) : entries !== null ? (
				<section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
					<div className="flex min-w-0 @3xl/main:flex-row flex-col @3xl/main:items-start @3xl/main:justify-between gap-3">
						<div className="min-w-0">
							<h2 className="font-heading text-lg tracking-tight">
								{tr("listTitle")}
							</h2>
							<p className="text-muted-foreground text-sm">
								{tr("listDescription")}
							</p>
						</div>
						<Button
							variant="outline"
							size="sm"
							onClick={() => {
								setEntries(null);
								setStatus(null);
							}}
						>
							<RotateCcw data-icon="inline-start" />
							{tr("another")}
						</Button>
					</div>
					<div className="grid max-w-md gap-1.5">
						<Label>{tr("stores")}</Label>
						<StoreMultiPicker
							label={tr("stores")}
							value={storeIds}
							invalid={storesInvalid && storeIds.length === 0}
							onChange={(ids) => {
								setStoreIds(ids);
								setStoresInvalid(false);
							}}
						/>
					</div>
					{entries.length === 0 ? (
						<p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground text-sm">
							{tr("empty")}
						</p>
					) : (
						<ul className="flex flex-col gap-2">
							{entries.map((entry) => (
								<li
									key={entry.key}
									className="flex min-w-0 @3xl/main:flex-row flex-col @3xl/main:items-center gap-3 rounded-xl p-3 ring-1 ring-foreground/10"
								>
									<div className="flex min-w-0 flex-1 items-start gap-3">
										<Checkbox
											className="mt-0.5"
											checked={entry.selected}
											aria-label={tr("select", { name: entry.name })}
											onCheckedChange={(checked) =>
												setEntries(
													(current) =>
														current?.map((e) =>
															e.key === entry.key
																? { ...e, selected: checked === true }
																: e,
														) ?? null,
												)
											}
										/>
										<div className="min-w-0">
											<p className="truncate font-semibold">{entry.name}</p>
											<p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-xs">
												<span className="inline-flex items-center gap-1">
													<CalendarRange className="size-3.5" />
													{entry.startsOn && entry.endsOn
														? formatVigencia(entry.startsOn, entry.endsOn)
														: tr("noDates")}
												</span>
												<span className="inline-flex items-center gap-1">
													<Package className="size-3.5" />
													{tr("products", { count: entry.items.length })}
												</span>
											</p>
										</div>
									</div>
									<div className="flex shrink-0 justify-end gap-2">
										<Button
											variant="outline"
											size="sm"
											onClick={() => setReviewing(entry)}
										>
											{tr("review")}
										</Button>
										<Button
											variant="outline"
											size="sm"
											className="border-destructive/50 text-destructive"
											onClick={() => removeEntry(entry.key)}
										>
											<Trash2 data-icon="inline-start" />
											{tr("remove")}
										</Button>
									</div>
								</li>
							))}
						</ul>
					)}
					<div className="flex justify-end">
						<Button
							onClick={() => void publishSelected()}
							disabled={batchPending}
						>
							<Send data-icon="inline-start" />
							{batchPending ? tr("publishing") : tr("publish")}
						</Button>
					</div>
				</section>
			) : null}
		</div>
	);
}
