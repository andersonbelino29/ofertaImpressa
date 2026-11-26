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
import { Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { createMarketOrganization } from "@/features/shell/company/lib/create-market-organization";
import { useRouter } from "@/i18n/navigation";
import { APP_HOME_PATH } from "../lib/paths";

type CreateOrganizationValues = { name: string };

/** "Nome do mercado": creates the account (organization) and makes it active. */
export function CreateOrganizationForm({
	onCreated,
}: {
	onCreated?: () => void;
}) {
	const t = useTranslations("Organization.create");
	const router = useRouter();

	const schema = useMemo(
		() => z.object({ name: z.string().trim().min(2, t("nameMin")) }),
		[t],
	);

	const form = useForm<CreateOrganizationValues>({
		resolver: zodResolver(schema),
		defaultValues: { name: "" },
		mode: "onTouched",
	});

	async function onSubmit(values: CreateOrganizationValues) {
		try {
			await createMarketOrganization({ name: values.name });
		} catch {
			toast.error(t("toastError"));
			return;
		}
		toast.success(t("toastSuccess"));
		if (onCreated) {
			onCreated();
			return;
		}
		router.push(APP_HOME_PATH);
	}

	return (
		<Form {...form}>
			<form
				onSubmit={form.handleSubmit(onSubmit)}
				className="space-y-5"
				noValidate
			>
				<FormField
					control={form.control}
					name="name"
					render={({ field }) => (
						<FormItem>
							<FormLabel>{t("nameLabel")}</FormLabel>
							<div className="relative">
								<Store className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
								<FormControl>
									<Input
										autoComplete="organization"
										placeholder={t("namePlaceholder")}
										className="h-11 bg-background pl-9"
										{...field}
									/>
								</FormControl>
							</div>
							<FormMessage />
						</FormItem>
					)}
				/>
				<Button
					type="submit"
					size="lg"
					disabled={form.formState.isSubmitting}
					className="h-11 w-full font-semibold uppercase tracking-wide"
				>
					{form.formState.isSubmitting ? t("submitting") : t("submit")}
				</Button>
			</form>
		</Form>
	);
}
