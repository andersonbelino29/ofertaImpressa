"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KioskFrame, KioskHome, kioskTheme } from "@offer-hub/kiosk-station";
import { DEFAULT_LAYOUT } from "@offer-hub/kiosks";
import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import {
	FormSectionTitle,
	formFieldLabelClass,
} from "@offer-hub/ui/components/form-section";
import { Input } from "@offer-hub/ui/components/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { Textarea } from "@offer-hub/ui/components/textarea";
import { ImageUp, Play, RotateCcw, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ChangeEvent, useMemo, useRef } from "react";
import { type Control, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Panel } from "@/features/shell/forms/panel";
import { useFormGuards } from "@/features/shell/forms/use-form-guards";
import { ScreenError } from "@/features/shell/states/screen-state";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useKioskLayout, useSaveLayout, useUploadLogo } from "../../api/hooks";
import { simulationHref } from "../../model/format";
import { LAYOUT_STYLES } from "../../model/labels";
import { formErrorsFromProblem } from "../../model/problem";
import type { LayoutView } from "../../model/types";
import {
	LAYOUT_FORM_FIELDS,
	LAYOUT_LIMITS,
	type LayoutFormValues,
	layoutFormSchema,
	layoutToForm,
	previewLook,
	toLayoutInput,
} from "../model/layout-form";

const STYLE_SWATCH = {
	classic: (primary: string) => primary,
	minimal: () => "#f7faf8",
	contrast: () => "#16232d",
};

function Counter({ value, max }: { value: string; max: number }) {
	const t = useTranslations("Kiosks.layout.editor");
	return (
		<span className="ml-auto text-muted-foreground text-xs tabular-nums">
			{t("chars", { count: value.length, max })}
		</span>
	);
}

function ColorField({
	control,
	name,
	label,
}: {
	control: Control<LayoutFormValues>;
	name: "primaryColor" | "secondaryColor";
	label: string;
}) {
	return (
		<FormField
			control={control}
			name={name}
			render={({ field }) => (
				<FormItem>
					<FormLabel className={formFieldLabelClass}>{label}</FormLabel>
					<div className="flex min-w-0 items-center gap-2">
						<input
							type="color"
							aria-label={label}
							value={
								/^#[0-9a-fA-F]{6}$/.test(field.value) ? field.value : "#000000"
							}
							onChange={(event) => field.onChange(event.target.value)}
							className="h-8 w-12 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5"
						/>
						<FormControl>
							<Input
								{...field}
								maxLength={7}
								className="min-w-0 font-mono uppercase"
								onChange={(event) => field.onChange(event.target.value.trim())}
							/>
						</FormControl>
					</div>
					<FormMessage />
				</FormItem>
			)}
		/>
	);
}

function LivePreview({
	control,
	storeName,
	storeLogoUrl,
	storeId,
	kioskId,
}: {
	control: Control<LayoutFormValues>;
	storeName: string;
	storeLogoUrl: string | null;
	storeId: string;
	kioskId?: string | null;
}) {
	const t = useTranslations("Kiosks.layout.editor");
	const values = useWatch({ control });
	const look = previewLook(values, DEFAULT_LAYOUT, storeLogoUrl);
	return (
		<Panel className="flex flex-col">
			<FormSectionTitle title={t("preview")} />
			<div className="flex flex-1 flex-col items-center gap-4">
				<div className="w-full max-w-[300px]" data-testid="layout-preview">
					<KioskFrame theme={kioskTheme(look)} className="w-full">
						<KioskHome
							layout={look}
							storeName={storeName}
							caption={t("previewCaption")}
						/>
					</KioskFrame>
				</div>
				<Button asChild className="w-full max-w-[300px]">
					<Link href={simulationHref(storeId, kioskId)}>
						<Play />
						{t("simulate")}
					</Link>
				</Button>
			</div>
		</Panel>
	);
}

function EditorForm({
	view,
	storeId,
	kioskId,
	storeName,
	storeLogoUrl,
	storePrimaryColor,
	storeSecondaryColor,
}: {
	view: LayoutView;
	storeId: string;
	kioskId?: string | null;
	storeName: string;
	storeLogoUrl: string | null;
	storePrimaryColor: string;
	storeSecondaryColor: string;
}) {
	const t = useTranslations("Kiosks.layout.editor");
	const styles = useTranslations("Kiosks.styles");
	const showError = useApiErrorToast();
	const save = useSaveLayout();
	const upload = useUploadLogo();
	const fileInput = useRef<HTMLInputElement>(null);
	const schema = useMemo(
		() =>
			layoutFormSchema({
				required: t("required"),
				max: (max) => t("max", { max }),
				color: t("color"),
			}),
		[t],
	);
	const form = useForm<LayoutFormValues>({
		resolver: zodResolver(schema),
		defaultValues: layoutToForm(view, storeLogoUrl),
		mode: "onTouched",
	});
	const values = useWatch({ control: form.control });

	const submit = form.handleSubmit(
		async (input) => {
			try {
				await save.mutateAsync(toLayoutInput(input, { storeId, kioskId }));
				form.reset(input);
				toast.success(t("saved"));
			} catch (error) {
				if (error instanceof ApiError) {
					const result = formErrorsFromProblem(error, LAYOUT_FORM_FIELDS);
					for (const field of result.fields)
						form.setError(field.name as keyof LayoutFormValues, {
							message: field.message,
						});
					if (result.handled) return;
				}
				showError(error);
			}
		},
		(errors) => {
			if (errors.title || errors.buttonLabel) toast.error(t("required"));
		},
	);
	useFormGuards({ dirty: form.formState.isDirty, onSave: () => void submit() });

	async function onFile(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;
		try {
			const url = await upload.mutateAsync(file);
			form.setValue("logoUrl", url, { shouldDirty: true });
			toast.success(t("logoUploaded"));
		} catch (error) {
			showError(error);
		}
	}

	return (
		<div className="grid min-w-0 @4xl/main:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6">
			<Panel>
				<FormSectionTitle
					title={t("identity")}
					aside={
						<Badge
							variant={view.layout.source === "kiosk" ? "success" : "secondary"}
						>
							{t(`source.${view.layout.source}`)}
						</Badge>
					}
				/>
				<p className="-mt-2 mb-4 text-muted-foreground text-xs">
					{kioskId ? t("device") : t("storeDefault")}
				</p>
				<Form {...form}>
					<form onSubmit={submit} noValidate className="grid gap-4">
						<FormField
							control={form.control}
							name="style"
							render={({ field }) => (
								<FormItem>
									<FormLabel className={formFieldLabelClass}>
										{t("style")}
									</FormLabel>
									<Select value={field.value} onValueChange={field.onChange}>
										<FormControl>
											<SelectTrigger className="w-full">
												<SelectValue />
											</SelectTrigger>
										</FormControl>
										<SelectContent>
											{LAYOUT_STYLES.map((style) => (
												<SelectItem key={style} value={style}>
													<span
														aria-hidden
														className="size-3 rounded-full ring-1 ring-foreground/20"
														style={{
															background: STYLE_SWATCH[style](
																values.primaryColor ??
																	DEFAULT_LAYOUT.primaryColor,
															),
														}}
													/>
													{styles(style)}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="title"
							render={({ field }) => (
								<FormItem>
									<div className="flex items-center gap-2">
										<FormLabel className={formFieldLabelClass}>
											{t("title")}
										</FormLabel>
										<Counter value={field.value} max={LAYOUT_LIMITS.title} />
									</div>
									<FormControl>
										<Input {...field} maxLength={LAYOUT_LIMITS.title} />
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="message"
							render={({ field }) => (
								<FormItem>
									<div className="flex items-center gap-2">
										<FormLabel className={formFieldLabelClass}>
											{t("message")}
										</FormLabel>
										<Counter value={field.value} max={LAYOUT_LIMITS.message} />
									</div>
									<FormControl>
										<Textarea
											{...field}
											rows={2}
											maxLength={LAYOUT_LIMITS.message}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="buttonLabel"
							render={({ field }) => (
								<FormItem>
									<div className="flex items-center gap-2">
										<FormLabel className={formFieldLabelClass}>
											{t("button")}
										</FormLabel>
										<Counter
											value={field.value}
											max={LAYOUT_LIMITS.buttonLabel}
										/>
									</div>
									<FormControl>
										<Input {...field} maxLength={LAYOUT_LIMITS.buttonLabel} />
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
						<div className="grid gap-2">
							<div className="grid gap-4 sm:grid-cols-2">
								<ColorField
									control={form.control}
									name="primaryColor"
									label={t("primary")}
								/>
								<ColorField
									control={form.control}
									name="secondaryColor"
									label={t("secondary")}
								/>
							</div>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="text-muted-foreground text-xs">
									{t("colorsHint")}
								</p>
								<Button
									type="button"
									size="sm"
									variant="ghost"
									onClick={() => {
										form.setValue("primaryColor", storePrimaryColor, {
											shouldDirty: true,
										});
										form.setValue("secondaryColor", storeSecondaryColor, {
											shouldDirty: true,
										});
									}}
								>
									<RotateCcw />
									{t("useStoreColors")}
								</Button>
							</div>
						</div>
						<div className="grid gap-2">
							<span className={formFieldLabelClass}>{t("logo")}</span>
							<div className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-dashed p-3">
								<div className="flex h-12 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-foreground/10">
									{values.logoUrl || storeLogoUrl ? (
										<span
											role="img"
											aria-label={t("logo")}
											className="size-full bg-center bg-contain bg-no-repeat"
											style={{
												backgroundImage: `url("${values.logoUrl || storeLogoUrl}")`,
											}}
										/>
									) : (
										<ImageUp className="size-5 text-muted-foreground" />
									)}
								</div>
								<div className="flex min-w-0 flex-1 flex-col gap-1">
									<div className="flex flex-wrap gap-2">
										<Button
											type="button"
											size="sm"
											variant="outline"
											onClick={() => fileInput.current?.click()}
											disabled={upload.isPending}
										>
											<ImageUp />
											{upload.isPending ? t("uploading") : t("upload")}
										</Button>
										{values.logoUrl ? (
											<Button
												type="button"
												size="sm"
												variant="ghost"
												onClick={() =>
													form.setValue("logoUrl", null, { shouldDirty: true })
												}
											>
												<RotateCcw />
												{t("useStoreLogo")}
											</Button>
										) : null}
									</div>
									<p className="text-muted-foreground text-xs">
										{t("logoHint")}
									</p>
								</div>
								<input
									ref={fileInput}
									type="file"
									accept="image/png,image/jpeg,image/webp"
									className="hidden"
									aria-label={t("upload")}
									onChange={onFile}
								/>
							</div>
						</div>
						<div className="flex justify-end">
							<Button
								type="submit"
								disabled={save.isPending}
								className="w-full sm:w-auto"
							>
								<Save />
								{save.isPending ? t("saving") : t("save")}
							</Button>
						</div>
					</form>
				</Form>
			</Panel>
			<LivePreview
				control={form.control}
				storeName={storeName}
				storeLogoUrl={storeLogoUrl}
				storeId={storeId}
				kioskId={kioskId}
			/>
		</div>
	);
}

/**
 * Layout of the Totem screen for a store (default) or one kiosk, with a live
 * preview that renders the same HOME component as the real Totem.
 */
export function KioskLayoutEditor({
	storeId,
	kioskId,
}: {
	storeId: string;
	kioskId?: string | null;
}) {
	const layout = useKioskLayout(storeId, kioskId);
	const stores = useStoreOptions();
	const store = stores.data?.find((s) => s.id === storeId);

	if (layout.isError) {
		return (
			<ScreenError error={layout.error} onRetry={() => void layout.refetch()} />
		);
	}
	if (!layout.data || stores.isPending) {
		return (
			<div className="grid @4xl/main:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6">
				<Skeleton className="h-[520px] rounded-xl" />
				<Skeleton className="h-[520px] rounded-xl" />
			</div>
		);
	}
	return (
		<EditorForm
			key={`${storeId}:${kioskId ?? "default"}:${layout.data.updatedAt ?? "none"}`}
			view={layout.data}
			storeId={storeId}
			kioskId={kioskId}
			storeName={store?.name ?? ""}
			storeLogoUrl={store?.logoUrl ?? null}
			storePrimaryColor={store?.primaryColor ?? DEFAULT_LAYOUT.primaryColor}
			storeSecondaryColor={
				store?.secondaryColor ?? DEFAULT_LAYOUT.secondaryColor
			}
		/>
	);
}
