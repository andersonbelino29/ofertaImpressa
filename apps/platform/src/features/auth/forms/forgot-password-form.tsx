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
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
	AuthAlert,
	AuthCardHeader,
	AuthSuccess,
} from "@/features/auth/components/auth-card-chrome";
import { authErrorKey } from "@/features/auth/model/auth-errors";
import { normalizeEmail } from "@/features/auth/model/sign-up";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

type ForgotPasswordValues = { email: string };

function resetRedirectUrl() {
	return `${window.location.origin}/reset-password`;
}

function BackToLogin({ label }: { label: string }) {
	return (
		<Link
			href="/login"
			className="mt-6 flex items-center justify-center gap-1.5 font-semibold text-primary text-sm underline-offset-4 hover:underline"
		>
			<ArrowLeft className="size-4" />
			{label}
		</Link>
	);
}

/** "Recuperar senha" → "Confira seu e-mail". */
export function ForgotPasswordForm() {
	const t = useTranslations("Auth.forgot");
	const fields = useTranslations("Auth.fields");
	const validation = useTranslations("Auth.validation");
	const errors = useTranslations("Auth.errors");
	const [sentTo, setSentTo] = useState<string | null>(null);
	const [failure, setFailure] = useState<string | null>(null);

	const schema = useMemo(
		() =>
			z.object({
				email: z
					.string()
					.trim()
					.pipe(z.email(validation("emailInvalid"))),
			}),
		[validation],
	);
	const form = useForm<ForgotPasswordValues>({
		resolver: zodResolver(schema),
		defaultValues: { email: "" },
		mode: "onTouched",
	});

	async function onSubmit(values: ForgotPasswordValues) {
		setFailure(null);
		const email = normalizeEmail(values.email);
		const { error } = await authClient.requestPasswordReset({
			email,
			redirectTo: resetRedirectUrl(),
		});
		if (error) {
			setFailure(errors(authErrorKey(error)));
			return;
		}
		setSentTo(email);
	}

	if (sentTo) {
		return (
			<div>
				<AuthSuccess title={t("sentTitle")}>
					<p>{t("sentDescription")}</p>
					<p className="break-all font-semibold text-foreground">{sentTo}</p>
				</AuthSuccess>
				<BackToLogin label={t("backToLogin")} />
			</div>
		);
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
			<BackToLogin label={t("backToLogin")} />
		</div>
	);
}
