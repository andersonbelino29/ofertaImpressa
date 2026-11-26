"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@offer-hub/ui/components/button";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import { Input } from "@offer-hub/ui/components/input";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { ArrowRight, Building2, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { formatCnpj, formatPhone } from "@/lib/br";
import { useCompanies, useUpdateCompany } from "../api/hooks";
import {
	type CompanyFormValues,
	companyFormSchema,
	companyToForm,
} from "../model/company-form";
import { SettingsCard } from "./settings-card";

const FIELDS: {
	name: keyof CompanyFormValues;
	mask?: (value: string) => string;
	type?: string;
	inputMode?: "numeric" | "email" | "tel";
	wide?: boolean;
}[] = [
	{ name: "tradeName", wide: true },
	{ name: "legalName", wide: true },
	{ name: "cnpj", mask: formatCnpj, inputMode: "numeric" },
	{ name: "phone", mask: formatPhone, type: "tel", inputMode: "tel" },
	{ name: "whatsapp", mask: formatPhone, type: "tel", inputMode: "tel" },
	{ name: "email", type: "email", inputMode: "email" },
];

/** "Dados da empresa": the first company of the organization (store-network). */
export function CompanyCard({ canEdit }: { canEdit: boolean }) {
	const t = useTranslations("Settings.company");
	const companies = useCompanies();
	const company = companies.data?.[0];

	return (
		<SettingsCard
			icon={Building2}
			title={t("title")}
			description={t("description")}
			className="@3xl/main:col-span-1"
		>
			{companies.isPending ? (
				<div className="space-y-3">
					{[0, 1, 2, 3].map((row) => (
						<Skeleton key={row} className="h-9 w-full" />
					))}
				</div>
			) : companies.isError ? (
				<div className="space-y-3 text-sm">
					<p className="text-muted-foreground">{t("loadError")}</p>
					<Button
						variant="outline"
						size="sm"
						onClick={() => void companies.refetch()}
					>
						{t("retry")}
					</Button>
				</div>
			) : company ? (
				<CompanyForm
					key={company.id}
					companyId={company.id}
					initial={companyToForm(company)}
					canEdit={canEdit}
				/>
			) : (
				<div className="flex flex-col items-start gap-3 rounded-lg bg-muted/50 p-4 text-sm">
					<p className="text-muted-foreground">{t("empty")}</p>
					<Button asChild size="sm">
						<Link href="/companies/new">
							<Plus data-icon="inline-start" />
							{t("create")}
						</Link>
					</Button>
				</div>
			)}
		</SettingsCard>
	);
}

function CompanyForm({
	companyId,
	initial,
	canEdit,
}: {
	companyId: string;
	initial: CompanyFormValues;
	canEdit: boolean;
}) {
	const t = useTranslations("Settings.company");
	const update = useUpdateCompany();
	const apiError = useApiErrorToast();
	const schema = useMemo(() => companyFormSchema(t), [t]);
	const form = useForm<CompanyFormValues>({
		resolver: zodResolver(schema),
		defaultValues: initial,
		mode: "onTouched",
	});

	async function onSubmit(values: CompanyFormValues) {
		try {
			await update.mutateAsync({ id: companyId, values });
		} catch (error) {
			if (error instanceof ApiError && error.errors.length > 0) {
				let placed = false;
				for (const [path, fieldError] of Object.entries(error.fieldErrors())) {
					if (path in values) {
						form.setError(path as keyof CompanyFormValues, {
							message: fieldError.message,
						});
						placed = true;
					}
				}
				if (placed) return;
			}
			apiError(error);
			return;
		}
		toast.success(t("saved"));
	}

	return (
		<Form {...form}>
			<form
				onSubmit={form.handleSubmit(onSubmit)}
				className="flex flex-1 flex-col gap-4"
				noValidate
			>
				<fieldset disabled={!canEdit} className="grid gap-3 sm:grid-cols-2">
					{FIELDS.map((item) => (
						<FormField
							key={item.name}
							control={form.control}
							name={item.name}
							render={({ field }) => (
								<FormItem className={item.wide ? "sm:col-span-2" : undefined}>
									<FormLabel>{t(`fields.${item.name}`)}</FormLabel>
									<FormControl>
										<Input
											type={item.type ?? "text"}
											inputMode={item.inputMode}
											{...field}
											onChange={(event) =>
												field.onChange(
													item.mask
														? item.mask(event.target.value)
														: event.target.value,
												)
											}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
					))}
				</fieldset>
				<div className="mt-auto flex flex-wrap items-center justify-between gap-3">
					<Link
						href={`/companies/${companyId}` as never}
						className="inline-flex items-center gap-1 font-medium text-primary text-sm hover:underline"
					>
						{t("fullData")}
						<ArrowRight className="size-3.5" />
					</Link>
					{canEdit ? (
						<Button type="submit" disabled={form.formState.isSubmitting}>
							{form.formState.isSubmitting ? t("saving") : t("save")}
						</Button>
					) : null}
				</div>
			</form>
		</Form>
	);
}
