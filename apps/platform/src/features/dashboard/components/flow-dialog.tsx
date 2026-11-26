"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@offer-hub/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@offer-hub/ui/components/dialog";
import { Field, FieldError, FieldLabel } from "@offer-hub/ui/components/field";
import { Input } from "@offer-hub/ui/components/input";
import { useTranslations } from "next-intl";
import { useEffect, useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { ApiError } from "@/lib/api/api-error";
import { useSaveStoreFlow, useStoreFlow } from "../api/hooks";
import {
	FLOW_ERROR,
	type FlowFormValues,
	flowFormSchema,
	toFlowInput,
} from "../model/flow-form";

/** "Inserir fluxo da loja": one value per store/day, saving replaces it. */
export function FlowDialog({
	open,
	onOpenChange,
	defaultStoreId,
	today,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	defaultStoreId: string;
	today: string;
	onSaved: (flow: { storeId: string; day: string }) => void;
}) {
	const t = useTranslations("Dashboard.flowDialog");
	const ids = useId();
	const form = useForm<FlowFormValues>({
		resolver: zodResolver(flowFormSchema),
		mode: "onTouched",
		defaultValues: { storeId: defaultStoreId, day: today, coupons: "" },
	});
	const { reset, setValue, getFieldState, watch } = form;
	const storeId = watch("storeId");
	const day = watch("day");
	const existing = useStoreFlow(storeId, day, open);
	const save = useSaveStoreFlow();

	useEffect(() => {
		if (open) reset({ storeId: defaultStoreId, day: today, coupons: "" });
	}, [open, defaultStoreId, today, reset]);

	const existingCoupons = existing.data?.coupons ?? null;
	useEffect(() => {
		if (existingCoupons !== null && !getFieldState("coupons").isDirty)
			setValue("coupons", String(existingCoupons));
	}, [existingCoupons, getFieldState, setValue]);

	const submit = form.handleSubmit(async (values) => {
		try {
			const saved = await save.mutateAsync(toFlowInput(values));
			toast.success(t("saved"));
			onOpenChange(false);
			onSaved({ storeId: saved.storeId, day: saved.day });
		} catch (error) {
			const fields: Record<string, { message: string }> =
				error instanceof ApiError ? error.fieldErrors() : {};
			let mapped = false;
			for (const name of ["storeId", "day", "coupons"] as const) {
				const field = fields[name];
				if (field) {
					form.setError(name, { message: field.message || FLOW_ERROR });
					mapped = true;
				}
			}
			if (!mapped) form.setError("root", { message: t("saveError") });
		}
	});

	const hint =
		existingCoupons !== null ? t("existing") : `${t("hint")}${t("afterSave")}`;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{t("title")}</DialogTitle>
					<DialogDescription>{t("description")}</DialogDescription>
				</DialogHeader>
				<form onSubmit={submit} noValidate className="flex flex-col gap-4">
					<Controller
						control={form.control}
						name="storeId"
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel>{t("store")}</FieldLabel>
								<StoreSelect
									value={field.value}
									onChange={(value) => {
										field.onChange(value);
										setValue("coupons", "", { shouldDirty: false });
									}}
									allowAll={false}
									placeholder={t("storePlaceholder")}
									label={t("store")}
									className="sm:w-full"
								/>
								<FieldError errors={[fieldState.error]} />
							</Field>
						)}
					/>
					<Controller
						control={form.control}
						name="day"
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor={`${ids}-day`}>{t("day")}</FieldLabel>
								<Input
									id={`${ids}-day`}
									type="date"
									{...field}
									onChange={(event) => {
										field.onChange(event);
										setValue("coupons", "", { shouldDirty: false });
									}}
									aria-invalid={fieldState.invalid}
								/>
								<FieldError errors={[fieldState.error]} />
							</Field>
						)}
					/>
					<Controller
						control={form.control}
						name="coupons"
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor={`${ids}-coupons`}>
									{t("coupons")}
								</FieldLabel>
								<Input
									id={`${ids}-coupons`}
									type="number"
									inputMode="numeric"
									min={0}
									max={2147483647}
									step={1}
									placeholder={
										existing.isFetching ? t("loadingValue") : t("placeholder")
									}
									{...field}
									aria-invalid={fieldState.invalid}
								/>
								<FieldError errors={[fieldState.error]} />
							</Field>
						)}
					/>
					<p className="rounded-lg bg-muted/60 px-3 py-2 text-muted-foreground text-xs leading-relaxed">
						{existing.isError ? t("loadError") : hint}
					</p>
					{form.formState.errors.root ? (
						<p role="alert" className="text-destructive text-sm">
							{form.formState.errors.root.message}
						</p>
					) : null}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
						>
							{t("cancel")}
						</Button>
						<Button type="submit" disabled={save.isPending}>
							{save.isPending ? t("saving") : t("save")}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
