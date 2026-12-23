"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { Input } from "@offer-hub/ui/components/input";
import { Label } from "@offer-hub/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { Textarea } from "@offer-hub/ui/components/textarea";
import { FileText, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import {
	useCreateWhatsappTemplate,
	useDeleteWhatsappTemplate,
	useSyncWhatsappTemplates,
	useWhatsappTemplates,
} from "@/features/shell/whatsapp/api/hooks";
import {
	TEMPLATE_CATEGORIES,
	type TemplateCategory,
	type WhatsappTemplate,
} from "@/features/shell/whatsapp/model/types";
import {
	emptyTemplateForm,
	TEMPLATE_BODY_MAX,
	type TemplateFormValues,
	templateServerErrors,
	templateTone,
	toTemplateInput,
	validateTemplateForm,
} from "@/features/shell/whatsapp/model/whatsapp";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { SettingsCard, StatusPill } from "./settings-card";

/**
 * Message templates of the connected number. Meta reviews each one; only the
 * approved ones can open a conversation outside the 24h window or go in a campaign.
 */
export function WhatsappTemplatesCard({ canManage }: { canManage: boolean }) {
	const t = useTranslations("Settings.integrations.whatsapp.templates");
	const showError = useApiErrorToast();
	const templates = useWhatsappTemplates();
	const sync = useSyncWhatsappTemplates();
	const remove = useDeleteWhatsappTemplate();
	const [creating, setCreating] = useState(false);
	const [toDelete, setToDelete] = useState<WhatsappTemplate | null>(null);
	const items = templates.data ?? [];

	function onDelete() {
		if (!toDelete) return;
		remove.mutate(toDelete.id, {
			onSuccess: () => {
				setToDelete(null);
				toast.success(t("deleted"));
			},
			onError: (error) => {
				setToDelete(null);
				showError(error);
			},
		});
	}

	return (
		<SettingsCard
			icon={FileText}
			title={t("title")}
			description={t("description")}
			className="@3xl/main:col-span-2 @6xl/main:col-span-3"
			action={
				canManage ? (
					<div className="flex flex-wrap justify-end gap-2">
						<Button
							variant="outline"
							disabled={sync.isPending}
							onClick={() =>
								sync.mutate(undefined, {
									onSuccess: () => toast.success(t("synced")),
									onError: showError,
								})
							}
						>
							<RefreshCw
								data-icon="inline-start"
								className={sync.isPending ? "animate-spin" : undefined}
							/>
							{t("sync")}
						</Button>
						<Button onClick={() => setCreating((open) => !open)}>
							<Plus data-icon="inline-start" />
							{t("new")}
						</Button>
					</div>
				) : null
			}
		>
			{creating && canManage ? (
				<TemplateForm onDone={() => setCreating(false)} />
			) : null}
			{templates.isPending ? (
				<Skeleton className="h-16 w-full" />
			) : templates.isError ? (
				<p role="alert" className="font-medium text-destructive text-sm">
					{t("loadError")}
				</p>
			) : items.length === 0 ? (
				<p className="text-muted-foreground text-sm">{t("empty")}</p>
			) : (
				<ul className="grid gap-3">
					{items.map((template) => (
						<li
							key={template.id}
							className="flex items-start justify-between gap-3 rounded-lg p-3 ring-1 ring-foreground/10"
						>
							<div className="min-w-0 space-y-1">
								<div className="flex flex-wrap items-center gap-2">
									<span className="font-medium text-sm">{template.name}</span>
									<StatusPill tone={templateTone(template.status)}>
										{t(`status.${template.status}`)}
									</StatusPill>
									<span className="text-muted-foreground text-xs">
										{t(`categories.${template.category}`)}
									</span>
								</div>
								<p className="whitespace-pre-wrap break-words text-muted-foreground text-sm">
									{template.body}
								</p>
							</div>
							{canManage ? (
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={t("delete", { name: template.name })}
									onClick={() => setToDelete(template)}
								>
									<Trash2 />
								</Button>
							) : null}
						</li>
					))}
				</ul>
			)}
			<ConfirmDialog
				open={toDelete !== null}
				onOpenChange={(open) => {
					if (!open) setToDelete(null);
				}}
				title={t("confirm.title", { name: toDelete?.name ?? "" })}
				description={t("confirm.description")}
				confirmLabel={t("confirm.confirm")}
				cancelLabel={t("confirm.cancel")}
				variant="destructive"
				pending={remove.isPending}
				onConfirm={onDelete}
			/>
		</SettingsCard>
	);
}

function TemplateForm({ onDone }: { onDone: () => void }) {
	const t = useTranslations("Settings.integrations.whatsapp.templates");
	const id = useId();
	const showError = useApiErrorToast();
	const create = useCreateWhatsappTemplate();
	const [values, setValues] = useState<TemplateFormValues>(emptyTemplateForm);
	const [attempted, setAttempted] = useState(false);
	const [serverErrors, setServerErrors] = useState<
		Partial<Record<keyof TemplateFormValues, string>>
	>({});
	const local = validateTemplateForm(values);
	const errorOf = (field: "name" | "body") => {
		if (serverErrors[field]) return serverErrors[field];
		const code = local[field];
		return attempted && code ? t(`validation.${code}`) : undefined;
	};
	const update = (patch: Partial<TemplateFormValues>) => {
		setValues((current) => ({ ...current, ...patch }));
		setServerErrors({});
	};

	function onSubmit(event: FormEvent) {
		event.preventDefault();
		setAttempted(true);
		if (Object.keys(local).length > 0) return;
		create.mutate(toTemplateInput(values), {
			onSuccess: () => {
				toast.success(t("created"));
				onDone();
			},
			onError: (error) => {
				if (error instanceof ApiError)
					setServerErrors(templateServerErrors(error));
				showError(error);
			},
		});
	}

	const nameError = errorOf("name");
	const bodyError = errorOf("body");

	return (
		<form
			noValidate
			onSubmit={onSubmit}
			className="grid gap-4 rounded-lg bg-muted/30 p-4"
		>
			<div className="grid @3xl/main:grid-cols-2 gap-4">
				<div className="grid gap-1.5">
					<Label htmlFor={`${id}-name`}>{t("form.name")}</Label>
					<Input
						id={`${id}-name`}
						value={values.name}
						placeholder="quinta_da_carne"
						aria-invalid={nameError ? true : undefined}
						onChange={(event) => update({ name: event.target.value })}
					/>
					<p
						className={
							nameError
								? "text-destructive text-xs"
								: "text-muted-foreground text-xs"
						}
					>
						{nameError ?? t("form.nameHint")}
					</p>
				</div>
				<div className="grid gap-1.5">
					<Label htmlFor={`${id}-category`}>{t("form.category")}</Label>
					<Select
						value={values.category}
						onValueChange={(category) =>
							update({ category: category as TemplateCategory })
						}
					>
						<SelectTrigger id={`${id}-category`} className="h-9 w-full">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{TEMPLATE_CATEGORIES.map((category) => (
								<SelectItem key={category} value={category}>
									{t(`categories.${category}`)}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<p className="text-muted-foreground text-xs">
						{t("form.categoryHint")}
					</p>
				</div>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor={`${id}-body`}>{t("form.body")}</Label>
				<Textarea
					id={`${id}-body`}
					rows={5}
					value={values.body}
					aria-invalid={bodyError ? true : undefined}
					onChange={(event) => update({ body: event.target.value })}
				/>
				<p
					className={
						bodyError
							? "text-destructive text-xs"
							: "text-muted-foreground text-xs"
					}
				>
					{bodyError ??
						t("form.bodyHint", {
							count: values.body.length,
							max: TEMPLATE_BODY_MAX,
						})}
				</p>
			</div>
			<div className="flex justify-end gap-2">
				<Button type="button" variant="ghost" onClick={onDone}>
					{t("form.cancel")}
				</Button>
				<Button type="submit" disabled={create.isPending}>
					{create.isPending ? t("form.saving") : t("form.submit")}
				</Button>
			</div>
		</form>
	);
}
