"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@offer-hub/ui/components/button";
import {
	Form,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import {
	FormSectionTitle,
	formFieldLabelClass,
} from "@offer-hub/ui/components/form-section";
import { Kbd } from "@offer-hub/ui/components/kbd";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { Building2, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { DiscardDialog } from "@/features/shell/forms/discard-dialog";
import { Panel, Required } from "@/features/shell/forms/panel";
import { useFormGuards } from "@/features/shell/forms/use-form-guards";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import type { Company } from "../../companies/model/types";
import { AddressFields } from "../../shared/components/address-fields";
import { CnpjLookupButton } from "../../shared/components/cnpj-lookup-button";
import { TextField } from "../../shared/components/masked-field";
import { typeCnpj, typePhone } from "../../shared/model/br-format";
import {
	addressFromLookup,
	identityFromLookup,
} from "../../shared/model/lookup";
import { formErrorsFromProblem } from "../../shared/model/problem";
import type { CnpjLookup } from "../../shared/model/types";
import { useSaveStore } from "../api/hooks";
import { storeHref } from "../model/filters";
import {
	STORE_FORM_FIELDS,
	type StoreFormValues,
	storeFormSchema,
	toOpeningHours,
	toStoreInput,
} from "../model/store-form";
import { ColorField } from "./color-field";
import { LogoField } from "./logo-field";
import { OpeningHoursEditor } from "./opening-hours-editor";
import { TotemPreview } from "./totem-preview";

/** Cadastro da loja: create or edit (opening hours saved right after). */
export function StoreForm({
	defaultValues,
	storeId,
	companies,
}: {
	defaultValues: StoreFormValues;
	storeId?: string;
	/** Active companies (the current one is kept when inactive). */
	companies: Pick<Company, "id" | "tradeName" | "legalName">[];
}) {
	const t = useTranslations("Stores.form");
	const router = useRouter();
	const showError = useApiErrorToast();
	const save = useSaveStore(storeId);
	const [discarding, setDiscarding] = useState(false);
	const schema = useMemo(
		() =>
			storeFormSchema({
				company: t("validation.company"),
				legalName: t("validation.legalName"),
				name: t("validation.name"),
				cnpj: t("validation.cnpj"),
				phone: t("validation.phone"),
				whatsapp: t("validation.phone"),
				zipCode: t("validation.zipCode"),
				state: t("validation.state"),
				color: t("validation.color"),
				hours: t("hours.invalid"),
			}),
		[t],
	);
	const form = useForm<StoreFormValues>({
		resolver: zodResolver(schema),
		defaultValues,
		mode: "onTouched",
	});
	const [name, primaryColor, secondaryColor, logoUrl] = useWatch({
		control: form.control,
		name: ["name", "primaryColor", "secondaryColor", "logoUrl"],
	});
	const dirty = form.formState.isDirty;
	const saving = save.isPending;

	const submit = form.handleSubmit(async (values) => {
		try {
			const saved = await save.mutateAsync({
				store: toStoreInput(values),
				openingHours: toOpeningHours(values),
			});
			form.reset(values);
			toast.success(storeId ? t("saved") : t("created"));
			router.push(storeHref(saved.id));
		} catch (error) {
			if (error instanceof ApiError) {
				const result = formErrorsFromProblem(error, STORE_FORM_FIELDS, {
					tradeName: "name",
				});
				for (const field of result.fields)
					form.setError(field.name as keyof StoreFormValues, {
						message: field.message,
					});
				if (result.handled) {
					form.setFocus(result.fields[0]?.name as keyof StoreFormValues);
					return;
				}
			}
			showError(error);
		}
	});
	useFormGuards({ dirty, onSave: () => void submit() });

	const leave = () => router.push(storeId ? storeHref(storeId) : "/stores");

	const onCnpjFound = (result: CnpjLookup) => {
		const identity = identityFromLookup(result);
		const set = (field: keyof StoreFormValues, value: string | undefined) => {
			if (value)
				form.setValue(field, value, {
					shouldDirty: true,
					shouldValidate: true,
				});
		};
		set("cnpj", identity.cnpj);
		set("legalName", identity.legalName);
		set("name", identity.tradeName);
		set("phone", identity.phone);
		for (const [field, value] of Object.entries(addressFromLookup(result)))
			set(field as keyof StoreFormValues, value);
	};

	const noCompany = companies.length === 0;

	return (
		<Form {...form}>
			<form onSubmit={submit} noValidate className="grid min-w-0 gap-6">
				<div className="grid min-w-0 @5xl/main:grid-cols-[minmax(0,1fr)_20rem] gap-6">
					<div className="grid min-w-0 gap-6">
						<Panel>
							<FormSectionTitle title={t("sections.identification")} />
							<div className="grid min-w-0 @xl/main:grid-cols-2 gap-4">
								<TextField<StoreFormValues>
									name="cnpj"
									label={t("cnpj")}
									mask={typeCnpj}
									placeholder="00.000.000/0000-00"
									className="@xl/main:col-span-2"
									trailing={
										<CnpjLookupButton
											onFound={onCnpjFound}
											success={t("cnpjFound")}
										/>
									}
								/>
								<FormField
									control={form.control}
									name="companyId"
									render={({ field }) => (
										<FormItem className="@xl/main:col-span-2">
											<FormLabel className={formFieldLabelClass}>
												{t("company")}
												<Required />
											</FormLabel>
											{noCompany ? (
												<p className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
													<Building2 className="size-4 text-muted-foreground" />
													{t("noCompany")}
													<Link
														href="/companies/new"
														className="font-medium text-primary underline-offset-4 hover:underline"
													>
														{t("newCompany")}
													</Link>
												</p>
											) : (
												<Select
													value={field.value}
													onValueChange={(value) => {
														field.onChange(value);
														void form.trigger("companyId");
													}}
												>
													<SelectTrigger
														ref={field.ref}
														aria-label={t("company")}
														aria-invalid={
															Boolean(form.formState.errors.companyId) ||
															undefined
														}
														className="w-full"
													>
														<SelectValue
															placeholder={t("companyPlaceholder")}
														/>
													</SelectTrigger>
													<SelectContent>
														{companies.map((company) => (
															<SelectItem key={company.id} value={company.id}>
																{company.tradeName}
																<span className="text-muted-foreground text-xs">
																	{company.legalName}
																</span>
															</SelectItem>
														))}
													</SelectContent>
												</Select>
											)}
											<FormMessage />
										</FormItem>
									)}
								/>
								<TextField<StoreFormValues>
									name="legalName"
									label={t("legalName")}
									required
									maxLength={160}
								/>
								<TextField<StoreFormValues>
									name="name"
									label={t("name")}
									required
									maxLength={120}
								/>
							</div>
						</Panel>

						<Panel>
							<FormSectionTitle title={t("sections.contacts")} />
							<div className="grid min-w-0 @xl/main:grid-cols-2 gap-4">
								<TextField<StoreFormValues>
									name="phone"
									label={t("phone")}
									mask={typePhone}
									inputMode="tel"
									placeholder="(00) 0000-0000"
									autoComplete="tel"
								/>
								<TextField<StoreFormValues>
									name="whatsapp"
									label={t("whatsapp")}
									mask={typePhone}
									inputMode="tel"
									placeholder="(00) 00000-0000"
								/>
							</div>
						</Panel>

						<Panel>
							<FormSectionTitle title={t("sections.address")} />
							<AddressFields<StoreFormValues> />
						</Panel>

						<Panel>
							<FormSectionTitle title={t("sections.hours")} />
							<OpeningHoursEditor />
						</Panel>
					</div>

					<div className="grid min-w-0 content-start gap-6">
						<Panel className="@5xl/main:sticky @5xl/main:top-20">
							<FormSectionTitle title={t("sections.brand")} />
							<div className="grid gap-4">
								<div className="grid @5xl/main:grid-cols-1 @xl/main:grid-cols-2 gap-4">
									<ColorField name="primaryColor" label={t("primaryColor")} />
									<ColorField
										name="secondaryColor"
										label={t("secondaryColor")}
									/>
								</div>
								<LogoField />
								<TotemPreview
									name={name || t("previewName")}
									logoUrl={logoUrl}
									primaryColor={primaryColor}
									secondaryColor={secondaryColor}
									title={t("previewTitle")}
									button={t("previewButton")}
									caption={t("previewCaption")}
								/>
							</div>
						</Panel>
					</div>
				</div>

				<div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
					<span className="hidden text-muted-foreground text-xs sm:mr-auto sm:inline-flex sm:items-center sm:gap-1">
						<Info className="size-3.5" />
						{t("shortcut")} <Kbd>Ctrl</Kbd>+<Kbd>S</Kbd>
					</span>
					<Button
						type="button"
						variant="outline"
						onClick={() => (dirty ? setDiscarding(true) : leave())}
						disabled={saving}
					>
						{t("cancel")}
					</Button>
					<Button type="submit" disabled={saving || noCompany}>
						{saving ? t("saving") : storeId ? t("save") : t("create")}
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
