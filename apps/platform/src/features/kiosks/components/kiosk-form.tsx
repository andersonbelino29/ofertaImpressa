"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@offer-hub/ui/components/button";
import {
	Form,
	FormControl,
	FormDescription,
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
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { DiscardDialog } from "@/features/shell/forms/discard-dialog";
import { Panel } from "@/features/shell/forms/panel";
import { useFormGuards } from "@/features/shell/forms/use-form-guards";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useCreateKiosk, useUpdateKiosk } from "../api/hooks";
import {
	KIOSK_FORM_FIELDS,
	type KioskFormValues,
	kioskFormSchema,
	toKioskInput,
} from "../model/kiosk-form";
import {
	KIOSK_ORIENTATIONS,
	PAPER_WIDTH_OPTIONS,
	PRINTER_MODELS,
} from "../model/labels";
import { formErrorsFromProblem } from "../model/problem";

/** Cadastro do Totem: create (born waiting for activation) or edit. */
export function KioskForm({
	defaultValues,
	kioskId,
	code,
}: {
	defaultValues: KioskFormValues;
	kioskId?: string;
	/** License code (read-only on edit). */
	code?: string | null;
}) {
	const t = useTranslations("Kiosks.form");
	const orientations = useTranslations("Kiosks.orientations");
	const router = useRouter();
	const showError = useApiErrorToast();
	const create = useCreateKiosk();
	const update = useUpdateKiosk(kioskId ?? "");
	const [discarding, setDiscarding] = useState(false);
	const schema = useMemo(
		() =>
			kioskFormSchema({
				name: t("validation.name"),
				nameMax: t("validation.nameMax"),
				store: t("validation.store"),
				inches: t("validation.inches"),
			}),
		[t],
	);
	const form = useForm<KioskFormValues>({
		resolver: zodResolver(schema),
		defaultValues,
		mode: "onTouched",
	});
	const saving = create.isPending || update.isPending;
	const dirty = form.formState.isDirty;

	const submit = form.handleSubmit(async (values) => {
		try {
			const input = toKioskInput(values);
			const saved = kioskId
				? await update.mutateAsync(input)
				: await create.mutateAsync(input);
			form.reset(values);
			toast.success(kioskId ? t("saved") : t("created"));
			router.push(`/kiosks/${saved.id}`);
		} catch (error) {
			if (error instanceof ApiError) {
				const result = formErrorsFromProblem(error, KIOSK_FORM_FIELDS);
				for (const field of result.fields)
					form.setError(field.name as keyof KioskFormValues, {
						message: field.message,
					});
				if (result.handled) return;
			}
			showError(error);
		}
	});
	useFormGuards({ dirty, onSave: () => void submit() });

	const leave = () => router.push(kioskId ? `/kiosks/${kioskId}` : "/kiosks");

	return (
		<Form {...form}>
			<form onSubmit={submit} noValidate className="grid min-w-0 gap-6">
				<div className="grid min-w-0 @4xl/main:grid-cols-2 gap-6">
					<Panel>
						<FormSectionTitle title={t("sectionDevice")} />
						<div className="grid gap-4">
							<FormField
								control={form.control}
								name="name"
								render={({ field }) => (
									<FormItem>
										<FormLabel className={formFieldLabelClass}>
											{t("name")}
										</FormLabel>
										<FormControl>
											<Input
												{...field}
												placeholder={t("namePlaceholder")}
												maxLength={40}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="storeId"
								render={({ field, fieldState }) => (
									<FormItem>
										<FormLabel className={formFieldLabelClass}>
											{t("store")}
										</FormLabel>
										<StoreSelect
											value={field.value}
											onChange={(value) => {
												field.onChange(value);
												void form.trigger("storeId");
											}}
											allowAll={false}
											label={t("store")}
											className={`sm:w-full ${fieldState.error ? "border-destructive" : ""}`}
										/>
										<FormMessage />
									</FormItem>
								)}
							/>
							{kioskId ? (
								<div className="grid gap-2">
									<span className={formFieldLabelClass}>{t("code")}</span>
									<Input
										readOnly
										value={code ?? t("codePending")}
										className="font-mono"
									/>
								</div>
							) : null}
						</div>
					</Panel>
					<Panel>
						<FormSectionTitle title={t("sectionHardware")} />
						<div className="grid gap-4 sm:grid-cols-2">
							<FormField
								control={form.control}
								name="printerModel"
								render={({ field }) => (
									<FormItem className="sm:col-span-2">
										<FormLabel className={formFieldLabelClass}>
											{t("printerModel")}
										</FormLabel>
										<Select value={field.value} onValueChange={field.onChange}>
											<FormControl>
												<SelectTrigger className="w-full">
													<SelectValue />
												</SelectTrigger>
											</FormControl>
											<SelectContent>
												{PRINTER_MODELS.map((model) => (
													<SelectItem key={model} value={model}>
														{model}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="screenInches"
								render={({ field }) => (
									<FormItem>
										<FormLabel className={formFieldLabelClass}>
											{t("screenInches")}
										</FormLabel>
										<FormControl>
											<Input {...field} inputMode="decimal" />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="paperWidth"
								render={({ field }) => (
									<FormItem>
										<FormLabel className={formFieldLabelClass}>
											{t("paperWidth")}
										</FormLabel>
										<Select value={field.value} onValueChange={field.onChange}>
											<FormControl>
												<SelectTrigger className="w-full">
													<SelectValue />
												</SelectTrigger>
											</FormControl>
											<SelectContent>
												{PAPER_WIDTH_OPTIONS.map((width) => (
													<SelectItem key={width} value={String(width)}>
														{t("paper", { width })}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="orientation"
								render={({ field }) => (
									<FormItem className="sm:col-span-2">
										<FormLabel className={formFieldLabelClass}>
											{t("orientation")}
										</FormLabel>
										<Select value={field.value} onValueChange={field.onChange}>
											<FormControl>
												<SelectTrigger className="w-full">
													<SelectValue />
												</SelectTrigger>
											</FormControl>
											<SelectContent>
												{KIOSK_ORIENTATIONS.map((value) => (
													<SelectItem key={value} value={value}>
														{orientations(value)}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										<FormDescription>{t("orientationHint")}</FormDescription>
										<FormMessage />
									</FormItem>
								)}
							/>
						</div>
					</Panel>
				</div>

				{kioskId ? null : (
					<p className="flex items-start gap-2 rounded-lg bg-primary/5 px-4 py-3 text-sm ring-1 ring-primary/20">
						<Info className="mt-0.5 size-4 shrink-0 text-primary" />
						{t("note")}
					</p>
				)}

				<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<Button
						type="button"
						variant="outline"
						onClick={() => (dirty ? setDiscarding(true) : leave())}
						disabled={saving}
					>
						{t("cancel")}
					</Button>
					<Button type="submit" disabled={saving}>
						{saving ? t("saving") : kioskId ? t("save") : t("create")}
					</Button>
				</div>
				<DiscardDialog
					open={discarding}
					onOpenChange={setDiscarding}
					onConfirm={leave}
				/>
			</form>
		</Form>
	);
}
