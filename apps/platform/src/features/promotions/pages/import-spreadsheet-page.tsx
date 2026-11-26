"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Download, FileSpreadsheet, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { ForbiddenState } from "@/features/shell/states/screen-state";
import { useRouter } from "@/i18n/navigation";
import { useImportSpreadsheet } from "../api/hooks";
import { FilePicker } from "../components/file-picker";
import { ProcessingOverlay } from "../components/processing-overlay";
import { PromotionEditor } from "../components/promotion-editor";
import { StatusLine } from "../components/status-line";
import { usePublishDraft } from "../components/use-publish-draft";
import { type Draft, draftItemsFrom, emptyDraft } from "../model/draft";
import { type ImportStatus, importStatus } from "../model/import-status";
import { TEMPLATE_HREF } from "../model/labels";
import { messageOf } from "../model/problem";

export function ImportSpreadsheetPage() {
	const t = useTranslations("Promotions");
	const ti = useTranslations("Promotions.import");
	const access = usePermissions();
	const router = useRouter();
	const upload = useImportSpreadsheet();
	const publish = usePublishDraft("spreadsheet", () =>
		router.push("/promotions"),
	);
	const [draft, setDraft] = useState<{ key: number; value: Draft } | null>(
		null,
	);
	const [status, setStatus] = useState<ImportStatus | null>(null);

	if (!access.isLoading && !access.can("promotion:create"))
		return <ForbiddenState />;

	const onFile = (file: File) => {
		setStatus({ tone: "progress", text: ti("reading") });
		upload.mutate(file, {
			onSuccess: (result) => {
				setDraft({
					key: Date.now(),
					value: emptyDraft({ items: draftItemsFrom(result.items) }),
				});
				setStatus(importStatus(result, ti));
			},
			onError: (error) =>
				setStatus({
					tone: "error",
					text: ti("error", { message: messageOf(error) }),
				}),
		});
	};

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={ti("title")}
				description={ti("description")}
				crumbs={[{ title: t("list.title"), href: "/promotions" }]}
				current={ti("title")}
				actions={
					<Button variant="secondary" asChild>
						<a href={TEMPLATE_HREF} download>
							<Download data-icon="inline-start" />
							{ti("template")}
						</a>
					</Button>
				}
			/>
			<ProcessingOverlay
				kind={
					upload.isPending
						? "normalizing"
						: publish.pending
							? "publishing"
							: null
				}
			/>
			{draft ? null : (
				<FilePicker
					icon={FileSpreadsheet}
					label={ti("choose")}
					hint={ti("chooseHint")}
					accept=".xlsx,.xls,.csv"
					disabled={upload.isPending}
					onFile={onFile}
				/>
			)}
			{status ? (
				<StatusLine tone={status.tone}>{status.text}</StatusLine>
			) : null}
			{draft ? (
				<>
					<div className="flex justify-end">
						<Button
							variant="outline"
							size="sm"
							onClick={() => {
								setDraft(null);
								setStatus(null);
							}}
						>
							<RotateCcw data-icon="inline-start" />
							{ti("another")}
						</Button>
					</div>
					<PromotionEditor
						key={draft.key}
						mode="spreadsheet"
						title={t("editor.importTitle")}
						initial={draft.value}
						submitLabel={t("editor.publish")}
						submittingLabel={t("editor.publishing")}
						pending={publish.pending}
						serverErrors={publish.serverErrors}
						onSubmit={publish.submit}
						onCancel={() => router.push("/promotions")}
					/>
				</>
			) : null}
		</div>
	);
}
