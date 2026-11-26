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
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
	AuthAlert,
	AuthCardHeader,
} from "@/features/auth/components/auth-card-chrome";
import { PasswordInput } from "@/features/auth/components/password-input";
import { authErrorKey } from "@/features/auth/model/auth-errors";
import { normalizeEmail } from "@/features/auth/model/sign-up";
import { resolvePostAuthPath } from "@/features/shell/company/lib/resolve-post-auth-path";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

type SignInValues = { email: string; password: string };

/** Only same-site paths are followed after the login (`?callbackUrl=/stores`). */
export function safeCallbackUrl(value: string | null) {
	if (!value?.startsWith("/") || value.startsWith("//")) return null;
	return value;
}

export function SignInForm() {
	const t = useTranslations("Auth.signIn");
	const fields = useTranslations("Auth.fields");
	const validation = useTranslations("Auth.validation");
	const errors = useTranslations("Auth.errors");
	const router = useRouter();
	const searchParams = useSearchParams();
	const [failure, setFailure] = useState<string | null>(null);

	const schema = useMemo(
		() =>
			z.object({
				email: z
					.string()
					.trim()
					.pipe(z.email(validation("emailInvalid"))),
				password: z.string().min(1, validation("passwordRequired")),
			}),
		[validation],
	);

	const form = useForm<SignInValues>({
		resolver: zodResolver(schema),
		defaultValues: { email: "", password: "" },
		mode: "onTouched",
	});

	async function onSubmit(values: SignInValues) {
		setFailure(null);
		const { error } = await authClient.signIn.email({
			email: normalizeEmail(values.email),
			password: values.password,
		});
		if (error) {
			setFailure(errors(authErrorKey(error)));
			return;
		}
		const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));
		router.push((await resolvePostAuthPath(callbackUrl)) as never);
	}

	const submitting = form.formState.isSubmitting;

	return (
		<div>
			<AuthCardHeader title={t("title")} description={t("description")} />

			<Form {...form}>
				<form
					onSubmit={form.handleSubmit(onSubmit)}
					className="space-y-4"
					noValidate
				>
					{failure ? <AuthAlert>{failure}</AuthAlert> : null}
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
										placeholder={fields("emailPlaceholder")}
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
						name="password"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{fields("password")}</FormLabel>
								<FormControl>
									<PasswordInput autoComplete="current-password" {...field} />
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>

					<div className="flex justify-end">
						<Link
							href="/forgot-password"
							className="font-semibold text-primary text-sm underline-offset-4 hover:underline"
						>
							{t("forgotPassword")}
						</Link>
					</div>

					<Button
						type="submit"
						size="lg"
						disabled={submitting}
						className="h-12 w-full font-bold uppercase tracking-wide"
					>
						{submitting ? t("submitting") : t("submit")}
					</Button>
				</form>
			</Form>

			<p className="mt-6 text-center text-muted-foreground text-sm">
				{t("noAccount")}{" "}
				<Link
					href="/register"
					className="font-semibold text-primary underline-offset-4 hover:underline"
				>
					{t("trial")}
				</Link>
			</p>
		</div>
	);
}
