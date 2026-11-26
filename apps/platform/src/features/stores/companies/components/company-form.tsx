"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@offer-hub/ui/components/button";
import { Form } from "@offer-hub/ui/components/form";
import { FormSectionTitle } from "@offer-hub/ui/components/form-section";
import { Kbd } from "@offer-hub/ui/components/kbd";
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { DiscardDialog } from "@/features/shell/forms/discard-dialog";
import { Panel } from "@/features/shell/forms/panel";
import { useFormGuards } from "@/features/shell/forms/use-form-guards";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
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
import { useSaveCompany } from "../api/hooks";
import {
	COMPANY_FORM_FIELDS,
	type CompanyFormValues,
	companyFormSchema,
	toCompanyInput,
} from "../model/company-form";
import { companyHref } from "../model/filters";

/** Cadastro da empresa: E-mail and WhatsApp are required. */
export function CompanyForm({
	defaultValues,
	companyId,
}: {
	defaultValues: CompanyFormValues;
	companyId?: string;
}) {
	const t = useTranslations("Companies.form");
	const router = useRouter();
	const showError = useApiErrorToast();
	const save = useSaveCompany(companyId);
	const [discarding, setDiscarding] = useState(false);
	const schema = useMemo(
		() =>
			companyFormSchema({
				cnpj: t("validation.cnpj"),
				legalName: t("validation.legalName"),
				tradeName: t("validation.tradeName"),
				email: t("validation.email"),
				emailInvalid: t("validation.emailInvalid"),
				whatsapp: t("validation.whatsapp"),
				whatsappInvalid: t("validation.whatsappInvalid"),
				phone: t("validation.phone"),
				zipCode: t("validation.zipCode"),
				state: t("validation.state"),
			}),
		[t],
	);
	const form = useForm<CompanyFormValues>({
		resolver: zodResolver(schema),
		defaultValues,
		mode: "onTouched",
	});
	const dirty = form.formState.isDirty;
	const saving = save.isPending;

	const submit = form.handleSubmit(async (values) => {
		try {
			const saved = await save.mutateAsync(toCompanyInput(values));
			form.reset(values);
			toast.success(companyId ? t("saved") : t("created"));
			router.push(companyHref(saved.id));
		} catch (error) {
			if (error instanceof ApiError) {
				const result = formErrorsFromProblem(error, COMPANY_FORM_FIELDS);
				for (const field of result.fields)
					form.setError(field.name as keyof CompanyFormValues, {
						message: field.message,
					});
				if (result.handled) {
					form.setFocus(result.fields[0]?.name as keyof CompanyFormValues);
					return;
				}
			}
			showError(error);
		}
	});
	useFormGuards({ dirty, onSave: () => void submit() });

	const leave = () =>
		router.push(companyId ? companyHref(companyId) : "/companies");

	const onCnpjFound = (result: CnpjLookup) => {
		const identity = identityFromLookup(result);
		const set = (field: keyof CompanyFormValues, value: string | undefined) => {
			if (value)
				form.setValue(field, value, {
					shouldDirty: true,
					shouldValidate: true,
				});
		};
		set("cnpj", identity.cnpj);
		set("legalName", identity.legalName);
		set("tradeName", identity.tradeName);
		set("phone", identity.phone);
		if (!form.getValues("email")) set("email", identity.email);
		for (const [field, value] of Object.entries(addressFromLookup(result)))
			set(field as keyof CompanyFormValues, value);
	};

	return (
		<Form {...form}>
			<form onSubmit={submit} noValidate className="grid min-w-0 gap-6">
				<Panel>
					<FormSectionTitle title={t("sections.identification")} />
					<div className="grid min-w-0 @xl/main:grid-cols-2 gap-4">
						<TextField<CompanyFormValues>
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
						<TextField<CompanyFormValues>
							name="tradeName"
							label={t("tradeName")}
							required
							maxLength={120}
						/>
						<TextField<CompanyFormValues>
							name="legalName"
							label={t("legalName")}
							required
							maxLength={160}
						/>
					</div>
				</Panel>

				<Panel>
					<FormSectionTitle title={t("sections.contacts")} />
					<div className="grid min-w-0 @xl/main:grid-cols-3 gap-4">
						<TextField<CompanyFormValues>
							name="email"
							label={t("email")}
							required
							type="email"
							inputMode="email"
							autoComplete="email"
							placeholder="contato@empresa.com.br"
							maxLength={160}
						/>
						<TextField<CompanyFormValues>
							name="whatsapp"
							label={t("whatsapp")}
							required
							mask={typePhone}
							inputMode="tel"
							placeholder="(00) 00000-0000"
						/>
						<TextField<CompanyFormValues>
							name="phone"
							label={t("phone")}
							mask={typePhone}
							inputMode="tel"
							placeholder="(00) 0000-0000"
							autoComplete="tel"
						/>
					</div>
				</Panel>

				<Panel>
					<FormSectionTitle title={t("sections.address")} />
					<AddressFields<CompanyFormValues> />
				</Panel>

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
					<Button type="submit" disabled={saving}>
						{saving ? t("saving") : companyId ? t("save") : t("create")}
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
