"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Checkbox } from "@offer-hub/ui/components/checkbox";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { Input } from "@offer-hub/ui/components/input";
import { Label } from "@offer-hub/ui/components/label";
import {
	ArrowRight,
	CalendarRange,
	DatabaseZap,
	Package,
	RotateCcw,
	Search,
	Send,
	Store,
	Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { ForbiddenState } from "@/features/shell/states/screen-state";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link } from "@/i18n/navigation";
import { useImportSysmo, usePublishPromotion } from "../api/hooks";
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
import { formatVigencia, todayInBrazil } from "../model/format";
import type { ImportStatus } from "../model/import-status";
import { messageOf } from "../model/problem";
import {
	defaultSysmoPeriod,
	needsSysmoSetup,
	type SysmoEntry,
	sysmoEntries,
} from "../model/sysmo";
import { sysmoLogLine } from "../model/sysmo-log";

const SOURCE = "erp_api" as const;

const entryDraft = (entry: SysmoEntry): Draft => ({
	storeIds: entry.storeIds,
	name: entry.name,
	startsOn: entry.startsOn,
	endsOn: entry.endsOn,
	items: draftItemsFrom(entry.items),
});

/** Promoções › Buscar do Sysmo: period → promotions of the linked stores → publish. */
export function ImportSysmoPage() {
	const t = useTranslations("Promotions");
	const ts = useTranslations("Promotions.sysmo");
	const tLog = useTranslations("Promotions.processing.log");
	const id = useId();
	const access = usePermissions();
	const [log, setLog] = useState<string[]>([]);
	const fetchSysmo = useImportSysmo((event) => {
		setLog((lines) => [...lines, sysmoLogLine(event, tLog)].slice(-12));
	});
	const publishOne = usePublishPromotion();
	const stores = useStoreOptions();
	const [period, setPeriod] = useState(() =>
		defaultSysmoPeriod(todayInBrazil()),
	);
	const [entries, setEntries] = useState<SysmoEntry[] | null>(null);
	const [status, setStatus] = useState<ImportStatus | null>(null);
	const [warning, setWarning] = useState<string | null>(null);
	const [setup, setSetup] = useState(false);
	const [reviewing, setReviewing] = useState<SysmoEntry | null>(null);
	const [batchPending, setBatchPending] = useState(false);
	const storeNames = useMemo(
		() => new Map((stores.data ?? []).map((s) => [s.id, s.name])),
		[stores.data],
	);
	const removeEntry = (key: string) =>
		setEntries((current) => current?.filter((e) => e.key !== key) ?? null);
	const review = usePublishDraft(SOURCE, () => {
		if (reviewing) removeEntry(reviewing.key);
		setReviewing(null);
	});

	if (!access.isLoading && !access.can("promotion:create"))
		return <ForbiddenState />;

	const search = () => {
		setLog([]);
		setStatus({ tone: "progress", text: ts("fetching") });
		setWarning(null);
		setSetup(false);
		fetchSysmo.mutate(period, {
			onSuccess: (result) => {
				setEntries(sysmoEntries(result.promotions));
				setWarning(result.warning);
				setStatus({
					tone: "success",
					text: ts("found", { count: result.promotions.length }),
				});
			},
			onError: (error) => {
				setSetup(needsSysmoSetup(error));
				setStatus({
					tone: "error",
					text: ts("error", { message: messageOf(error) }),
				});
			},
		});
	};

	const publishSelected = async () => {
		const selected = (entries ?? []).filter((e) => e.selected);
		if (selected.length === 0) {
			setStatus({ tone: "error", text: ts("noneSelected") });
			return;
		}
		const invalid = selected.find(
			(entry) =>
				Object.keys(validateDraft(entryDraft(entry), SOURCE)).length > 0,
		);
		if (invalid) {
			setStatus({
				tone: "error",
				text: ts("invalidSelected", { name: invalid.name }),
			});
			return;
		}
		setBatchPending(true);
		let published = 0;
		try {
			for (const entry of selected) {
				await publishOne.mutateAsync({
					storeIds: entry.storeIds,
					name: entry.name,
					startsOn: entry.startsOn,
					endsOn: entry.endsOn,
					source: SOURCE,
					items: toItemInputs(draftItemsFrom(entry.items)),
				});
				published += 1;
				removeEntry(entry.key);
			}
			const message = ts("published", { promotions: published });
			toast.success(message);
			setStatus({ tone: "success", text: message });
		} catch (error) {
			setStatus({
				tone: "error",
				text: ts("error", { message: messageOf(error) }),
			});
		} finally {
			setBatchPending(false);
		}
	};

	const overlay = fetchSysmo.isPending
		? "sysmo"
		: batchPending || review.pending
			? "publishing"
			: null;
	const storesOf = (entry: SysmoEntry) =>
		entry.storeIds
			.map((storeId) => storeNames.get(storeId) ?? storeId)
			.join(", ");

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={ts("title")}
				description={ts("description")}
				crumbs={[{ title: t("list.title"), href: "/promotions" }]}
				current={ts("title")}
			/>
			<ProcessingOverlay
				kind={overlay}
				log={overlay === "sysmo" ? log : undefined}
			/>

			{entries === null && !reviewing ? (
				<section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6">
					<div className="grid max-w-xl gap-3 sm:grid-cols-2">
						<div className="grid gap-1.5">
							<Label htmlFor={`${id}-from`}>{ts("from")}</Label>
							<Input
								id={`${id}-from`}
								type="date"
								value={period.from}
								onChange={(event) =>
									setPeriod((p) => ({ ...p, from: event.target.value }))
								}
							/>
						</div>
						<div className="grid gap-1.5">
							<Label htmlFor={`${id}-to`}>{ts("to")}</Label>
							<Input
								id={`${id}-to`}
								type="date"
								min={period.from || undefined}
								value={period.to}
								onChange={(event) =>
									setPeriod((p) => ({ ...p, to: event.target.value }))
								}
							/>
						</div>
					</div>
					<p className="text-muted-foreground text-sm">{ts("periodHint")}</p>
					<div>
						<Button onClick={search} disabled={fetchSysmo.isPending}>
							<Search data-icon="inline-start" />
							{fetchSysmo.isPending ? ts("fetching") : ts("fetch")}
						</Button>
					</div>
				</section>
			) : null}

			{status && !reviewing ? (
				<StatusLine tone={status.tone}>{status.text}</StatusLine>
			) : null}
			{warning && !reviewing ? (
				<StatusLine tone="warning">{warning}</StatusLine>
			) : null}

			{setup && !reviewing ? (
				<EmptyState
					icon={<DatabaseZap />}
					title={ts("notConfigured")}
					description={ts("notConfiguredHint")}
					actions={
						<Button asChild>
							<Link href="/settings?tab=integrations">
								{ts("configure")}
								<ArrowRight data-icon="inline-end" />
							</Link>
						</Button>
					}
				/>
			) : null}

			{reviewing ? (
				<div className="flex min-w-0 flex-col gap-3">
					<div className="flex justify-end">
						<Button
							variant="outline"
							size="sm"
							onClick={() => setReviewing(null)}
						>
							{ts("backToList")}
						</Button>
					</div>
					<PromotionEditor
						key={reviewing.key}
						mode={SOURCE}
						title={t("editor.reviewTitle")}
						initial={entryDraft(reviewing)}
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
								{ts("listTitle")}
							</h2>
							<p className="text-muted-foreground text-sm">
								{ts("listDescription")}
							</p>
						</div>
						<Button
							variant="outline"
							size="sm"
							onClick={() => {
								setEntries(null);
								setStatus(null);
								setWarning(null);
							}}
						>
							<RotateCcw data-icon="inline-start" />
							{ts("again")}
						</Button>
					</div>
					{entries.length === 0 ? (
						<p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground text-sm">
							{ts("empty")}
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
											aria-label={ts("select", { name: entry.name })}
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
												<span>{ts("code", { code: entry.externalCode })}</span>
												<span className="inline-flex items-center gap-1">
													<CalendarRange className="size-3.5" />
													{formatVigencia(entry.startsOn, entry.endsOn)}
												</span>
												<span className="inline-flex items-center gap-1">
													<Package className="size-3.5" />
													{ts("products", { count: entry.items.length })}
												</span>
												<span
													className="inline-flex min-w-0 items-center gap-1"
													title={storesOf(entry)}
												>
													<Store className="size-3.5 shrink-0" />
													<span className="truncate">
														{ts("stores", { count: entry.storeIds.length })}
														{": "}
														{storesOf(entry)}
													</span>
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
											{ts("review")}
										</Button>
										<Button
											variant="outline"
											size="sm"
											className="border-destructive/50 text-destructive"
											onClick={() => removeEntry(entry.key)}
										>
											<Trash2 data-icon="inline-start" />
											{ts("remove")}
										</Button>
									</div>
								</li>
							))}
						</ul>
					)}
					<div className="flex justify-end">
						<Button
							onClick={() => void publishSelected()}
							disabled={batchPending || entries.length === 0}
						>
							<Send data-icon="inline-start" />
							{batchPending ? ts("publishing") : ts("publish")}
						</Button>
					</div>
				</section>
			) : null}
		</div>
	);
}
