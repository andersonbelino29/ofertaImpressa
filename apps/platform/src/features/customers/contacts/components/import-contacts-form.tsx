"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Label } from "@offer-hub/ui/components/label";
import { cn } from "@offer-hub/ui/lib/utils";
import {
	CircleAlert,
	CircleCheck,
	Download,
	FileSpreadsheet,
	RefreshCw,
	UploadCloud,
	UserPlus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type DragEvent, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ALL_STORES } from "@/features/shell/stores/store-options";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useImportContacts } from "../api/hooks";
import {
	formatFileSize,
	IMPORT_ACCEPT,
	IMPORT_TEMPLATE_URL,
	isSpreadsheet,
} from "../model/import-file";
import type { ImportResult } from "../model/types";

function ResultCard({
	label,
	value,
	tone,
	icon: Icon,
}: {
	label: string;
	value: number;
	tone: string;
	icon: typeof CircleCheck;
}) {
	return (
		<div className="flex items-center gap-3 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10">
			<span
				className={cn(
					"flex size-10 items-center justify-center rounded-lg",
					tone,
				)}
			>
				<Icon className="size-5" />
			</span>
			<div>
				<p className="text-muted-foreground text-xs">{label}</p>
				<p className="font-heading text-2xl tabular-nums">{value}</p>
			</div>
		</div>
	);
}

export function ImportResultSummary({
	result,
	onAgain,
}: {
	result: ImportResult;
	onAgain: () => void;
}) {
	const t = useTranslations("Contacts.import");
	return (
		<section aria-label={t("resultTitle")} className="grid gap-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h2 className="font-heading text-lg">{t("resultTitle")}</h2>
				<p className="text-muted-foreground text-sm">
					{t("done", { count: result.imported })}
				</p>
			</div>
			<div className="grid gap-3 sm:grid-cols-3">
				<ResultCard
					label={t("imported")}
					value={result.imported}
					tone="bg-primary/10 text-primary"
					icon={UserPlus}
				/>
				<ResultCard
					label={t("updated")}
					value={result.updated}
					tone="bg-chart-2/15 text-chart-2"
					icon={RefreshCw}
				/>
				<ResultCard
					label={t("skipped")}
					value={result.skipped.length}
					tone="bg-destructive/10 text-destructive"
					icon={CircleAlert}
				/>
			</div>
			{result.skipped.length > 0 ? (
				<div className="rounded-xl bg-card shadow-sm ring-1 ring-foreground/10">
					<h3 className="border-b px-4 py-3 font-medium text-sm">
						{t("skippedTitle")}
					</h3>
					<ul className="max-h-72 divide-y overflow-y-auto">
						{result.skipped.map((skip) => (
							<li
								key={`${skip.row}-${skip.reason}`}
								className="flex flex-col gap-0.5 px-4 py-2.5 text-sm sm:flex-row sm:gap-4"
							>
								<span className="w-20 shrink-0 font-medium tabular-nums">
									{t("row", { row: skip.row })}
								</span>
								<span className="text-muted-foreground">{skip.reason}</span>
							</li>
						))}
					</ul>
				</div>
			) : null}
			<div className="flex flex-col gap-2 sm:flex-row">
				<Button asChild>
					<Link href="/contacts">{t("viewContacts")}</Link>
				</Button>
				<Button variant="outline" onClick={onAgain}>
					{t("again")}
				</Button>
			</div>
		</section>
	);
}

/** Store + spreadsheet → `POST /v1/contacts/imports`, then the summary. */
export function ImportContactsForm({
	initialStoreId = "",
}: {
	initialStoreId?: string;
}) {
	const t = useTranslations("Contacts.import");
	const showError = useApiErrorToast();
	const upload = useImportContacts();
	const inputId = useId();
	const input = useRef<HTMLInputElement>(null);
	const [storeId, setStoreId] = useState(
		initialStoreId === ALL_STORES ? "" : initialStoreId,
	);
	const [file, setFile] = useState<File | null>(null);
	const [dragging, setDragging] = useState(false);
	const [errors, setErrors] = useState<{ store?: string; file?: string }>({});
	const [result, setResult] = useState<ImportResult | null>(null);

	function choose(next: File | undefined | null) {
		if (!next) return;
		if (!isSpreadsheet(next.name)) {
			setFile(null);
			setErrors((current) => ({ ...current, file: t("fileType") }));
			return;
		}
		setFile(next);
		setErrors((current) => ({ ...current, file: undefined }));
	}

	function onDrop(event: DragEvent<HTMLLabelElement>) {
		event.preventDefault();
		setDragging(false);
		choose(event.dataTransfer.files?.[0]);
	}

	async function submit() {
		const next = {
			store: storeId ? undefined : t("storeRequired"),
			file: file ? undefined : t("fileRequired"),
		};
		setErrors(next);
		if (!storeId || !file) return;
		try {
			const imported = await upload.mutateAsync({ storeId, file });
			setResult(imported);
			toast.success(t("done", { count: imported.imported }));
		} catch (error) {
			if (error instanceof ApiError && error.errors.length > 0) {
				const fieldErrors: typeof errors = {};
				for (const fieldError of error.errors) {
					if (fieldError.path === "storeId")
						fieldErrors.store = fieldError.message;
					else fieldErrors.file = fieldError.message;
				}
				setErrors(fieldErrors);
				return;
			}
			showError(error);
		}
	}

	if (result) {
		return (
			<ImportResultSummary
				result={result}
				onAgain={() => {
					setResult(null);
					setFile(null);
					if (input.current) input.current.value = "";
				}}
			/>
		);
	}

	return (
		<div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
			<form
				noValidate
				className="grid min-w-0 gap-5 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6"
				onSubmit={(event) => {
					event.preventDefault();
					void submit();
				}}
			>
				<div className="grid gap-2">
					<Label>{t("store")}</Label>
					<StoreSelect
						value={storeId}
						onChange={(value) => {
							setStoreId(value);
							setErrors((current) => ({ ...current, store: undefined }));
						}}
						allowAll={false}
						label={t("store")}
						placeholder={t("storePlaceholder")}
						className="sm:w-full"
					/>
					{errors.store ? (
						<p className="text-destructive text-sm">{errors.store}</p>
					) : null}
				</div>
				<div className="grid gap-2">
					<Label htmlFor={inputId}>{t("file")}</Label>
					<label
						htmlFor={inputId}
						onDragOver={(event) => {
							event.preventDefault();
							setDragging(true);
						}}
						onDragLeave={() => setDragging(false)}
						onDrop={onDrop}
						className={cn(
							"flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
							dragging
								? "border-primary bg-primary/5"
								: "border-border hover:border-primary/60 hover:bg-muted/40",
							errors.file && "border-destructive/60",
						)}
					>
						{file ? (
							<>
								<FileSpreadsheet className="size-8 text-primary" />
								<span className="break-all font-medium text-sm">
									{file.name}
								</span>
								<span className="text-muted-foreground text-xs">
									{formatFileSize(file.size)} · {t("change")}
								</span>
							</>
						) : (
							<>
								<UploadCloud className="size-8 text-muted-foreground" />
								<span className="font-medium text-sm">{t("dropHint")}</span>
								<span className="text-muted-foreground text-xs">
									{t("fileHint")}
								</span>
							</>
						)}
					</label>
					<input
						ref={input}
						id={inputId}
						type="file"
						accept={IMPORT_ACCEPT}
						className="sr-only"
						onChange={(event) => choose(event.target.files?.[0])}
					/>
					{errors.file ? (
						<p className="text-destructive text-sm">{errors.file}</p>
					) : null}
				</div>
				<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<Button variant="outline" asChild>
						<Link href="/contacts">{t("cancel")}</Link>
					</Button>
					<Button type="submit" disabled={upload.isPending}>
						<UploadCloud data-icon="inline-start" />
						{upload.isPending ? t("submitting") : t("submit")}
					</Button>
				</div>
			</form>
			<aside className="grid content-start gap-4 rounded-xl bg-primary/5 p-4 ring-1 ring-primary/15 sm:p-6">
				<div className="flex items-center gap-2">
					<FileSpreadsheet className="size-5 text-primary" />
					<h2 className="font-medium">{t("columnsTitle")}</h2>
				</div>
				<ul className="grid gap-2 text-sm">
					{(["name", "whatsapp", "tags"] as const).map((column) => (
						<li key={column} className="flex items-start gap-2">
							<CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" />
							<span>{t(`columns.${column}`)}</span>
						</li>
					))}
				</ul>
				<p className="text-muted-foreground text-xs leading-relaxed">
					{t("rules")}
				</p>
				<Button variant="outline" asChild className="justify-self-start">
					<a href={IMPORT_TEMPLATE_URL} download>
						<Download data-icon="inline-start" />
						{t("template")}
					</a>
				</Button>
			</aside>
		</div>
	);
}
