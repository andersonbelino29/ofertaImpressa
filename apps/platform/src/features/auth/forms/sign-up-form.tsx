"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@offer-hub/ui/components/button";
import { Checkbox } from "@offer-hub/ui/components/checkbox";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import { Input } from "@offer-hub/ui/components/input";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
	AuthAlert,
	AuthCardHeader,
} from "@/features/auth/components/auth-card-chrome";
import { PasswordInput } from "@/features/auth/components/password-input";
import { PasswordRequirements } from "@/features/auth/components/password-requirements";
import { authErrorKey } from "@/features/auth/model/auth-errors";
import {
	maskWhatsapp,
	normalizeEmail,
	SIGN_UP_DEFAULTS,
	type SignUpValues,
	signUpSchema,
	whatsappDigits,
} from "@/features/auth/model/sign-up";
import { createMarketOrganization } from "@/features/shell/company/lib/create-market-organization";
import {
	APP_HOME_PATH,
	CREATE_ORGANIZATION_PATH,
} from "@/features/shell/company/lib/paths";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

/**
 * "Conheça o OfertaHub": creates the user, then the market's organization
 * (named after "Nome do mercado") and opens the dashboard. The trial starts
 * with the account (billing).
 */
export function SignUpForm() {
	const t = useTranslations("Auth.signUp");
	const fields = useTranslations("Auth.fields");
	const validation = useTranslations("Auth.validation");
	const errors = useTranslations("Auth.errors");
	const router = useRouter();
	const [failure, setFailure] = useState<string | null>(null);

	const schema = useMemo(() => signUpSchema(validation), [validation]);
	const form = useForm<SignUpValues>({
		resolver: zodResolver(schema),
		defaultValues: SIGN_UP_DEFAULTS,
		mode: "onTouched",
	});
	const password = useWatch({ control: form.control, name: "password" }) ?? "";

	async function onSubmit(values: SignUpValues) {
		setFailure(null);
		const { error } = await authClient.signUp.email({
			email: normalizeEmail(values.email),
			password: values.password,
			name: values.fullName.trim(),
		});
		if (error) {
			const key = authErrorKey(error);
			if (key === "emailTaken") {
				form.setError(
					"email",
					{ message: errors("emailTaken") },
					{ shouldFocus: true },
				);
				return;
			}
			setFailure(errors(key === "generic" ? "signUpFailed" : key));
			return;
		}
		try {
			await createMarketOrganization({
				name: values.marketName,
				metadata: { whatsapp: whatsappDigits(values.whatsapp) },
			});
		} catch {
			toast.error(errors("organizationFailed"));
			router.push(CREATE_ORGANIZATION_PATH);
			return;
		}
		toast.success(t("toastSuccess"));
		router.push(APP_HOME_PATH);
	}

	const { isSubmitting, isValid } = form.formState;

	return (
		<div>
			<AuthCardHeader
				badge={t("badge")}
				title={t("title")}
				description={t("description")}
			/>

			<Form {...form}>
				<form
					onSubmit={form.handleSubmit(onSubmit)}
					className="space-y-4"
					noValidate
				>
					{failure ? <AuthAlert>{failure}</AuthAlert> : null}
					<FormField
						control={form.control}
						name="fullName"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{fields("fullName")}</FormLabel>
								<FormControl>
									<Input
										autoComplete="name"
										placeholder={fields("fullNamePlaceholder")}
										className="h-11 bg-background"
										{...field}
									/>
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<FormField
						control={form.control}
						name="marketName"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{fields("marketName")}</FormLabel>
								<FormControl>
									<Input
										autoComplete="organization"
										placeholder={fields("marketNamePlaceholder")}
										className="h-11 bg-background"
										{...field}
									/>
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<div className="grid gap-4 sm:grid-cols-2">
						<FormField
							control={form.control}
							name="email"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{fields("email")}</FormLabel>
									<FormControl>
										<Input
											type="email"
											autoComplete="email"
											inputMode="email"
											placeholder={fields("signUpEmailPlaceholder")}
											className="h-11 bg-background"
											{...field}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="whatsapp"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{fields("whatsapp")}</FormLabel>
									<FormControl>
										<Input
											type="tel"
											inputMode="numeric"
											autoComplete="tel-national"
											placeholder={fields("whatsappPlaceholder")}
											className="h-11 bg-background"
											{...field}
											onChange={(event) =>
												field.onChange(maskWhatsapp(event.target.value))
											}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
					</div>
					<FormField
						control={form.control}
						name="password"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{fields("password")}</FormLabel>
								<FormControl>
									<PasswordInput autoComplete="new-password" {...field} />
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					{password.length > 0 ? (
						<PasswordRequirements password={password} />
					) : null}
					<FormField
						control={form.control}
						name="confirmPassword"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{fields("confirmPassword")}</FormLabel>
								<FormControl>
									<PasswordInput autoComplete="new-password" {...field} />
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<FormField
						control={form.control}
						name="consent"
						render={({ field }) => (
							<FormItem>
								<div className="flex items-start gap-3 rounded-lg bg-muted/50 p-3">
									<FormControl>
										<Checkbox
											checked={field.value}
											onCheckedChange={(checked) => {
												field.onChange(checked === true);
												field.onBlur();
											}}
											className="mt-0.5"
										/>
									</FormControl>
									<FormLabel className="font-normal text-muted-foreground text-sm normal-case leading-snug tracking-normal">
										{t("consent")}
									</FormLabel>
								</div>
								<FormMessage />
							</FormItem>
						)}
					/>

					<Button
						type="submit"
						size="lg"
						disabled={isSubmitting || !isValid}
						className="h-12 w-full font-bold uppercase tracking-wide"
					>
						{isSubmitting ? t("submitting") : t("submit")}
					</Button>
				</form>
			</Form>

			<p className="mt-6 text-center text-muted-foreground text-sm">
				{t("hasAccount")}{" "}
				<Link
					href="/login"
					className="font-semibold text-primary underline-offset-4 hover:underline"
				>
					{t("signIn")}
				</Link>
			</p>
		</div>
	);
}
