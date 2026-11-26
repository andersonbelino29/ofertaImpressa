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
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
	AuthAlert,
	AuthCardHeader,
	AuthSuccess,
} from "@/features/auth/components/auth-card-chrome";
import { PasswordInput } from "@/features/auth/components/password-input";
import { PasswordRequirements } from "@/features/auth/components/password-requirements";
import { newPasswordSchema } from "@/features/auth/model/sign-up";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

type ResetPasswordValues = { password: string; confirmPassword: string };

/** Time on "Senha alterada!" before going to the login. */
export const RESET_REDIRECT_MS = 2500;

/** "Crie uma nova senha" (link from the e-mail) → "Senha alterada!". */
export function ResetPasswordForm() {
	const t = useTranslations("Auth.reset");
	const fields = useTranslations("Auth.fields");
	const validation = useTranslations("Auth.validation");
	const router = useRouter();
	const searchParams = useSearchParams();
	const token = searchParams.get("token");
	const linkError = searchParams.get("error");
	const [done, setDone] = useState(false);
	const [failure, setFailure] = useState<string | null>(null);

	const schema = useMemo(() => newPasswordSchema(validation), [validation]);
	const form = useForm<ResetPasswordValues>({
		resolver: zodResolver(schema),
		defaultValues: { password: "", confirmPassword: "" },
		mode: "onTouched",
	});
	const password = useWatch({ control: form.control, name: "password" }) ?? "";

	useEffect(() => {
		if (!done) return;
		const timer = setTimeout(() => router.push("/login"), RESET_REDIRECT_MS);
		return () => clearTimeout(timer);
	}, [done, router]);

	async function onSubmit(values: ResetPasswordValues) {
		setFailure(null);
		const { error } = await authClient.resetPassword({
			newPassword: values.password,
			token: token ?? "",
		});
		if (error) {
			setFailure(t("failed"));
			return;
		}
		setDone(true);
	}

	if (done) {
		return (
			<AuthSuccess
				title={t("doneTitle")}
				actions={
					<Button
						asChild
						size="lg"
						className="h-12 w-full font-bold uppercase tracking-wide"
					>
						<Link href="/login">{t("goToLogin")}</Link>
					</Button>
				}
			>
				<p>{t("doneDescription")}</p>
				<p>{t("doneRedirect")}</p>
			</AuthSuccess>
		);
	}

	if (!token || linkError) {
		return (
			<div>
				<AuthCardHeader
					badge={t("badge")}
					title={t("invalidTitle")}
					description={t("failed")}
				/>
				<Button
					asChild
					size="lg"
					className="h-12 w-full font-bold uppercase tracking-wide"
				>
					<Link href="/forgot-password">{t("requestNew")}</Link>
				</Button>
				<Link
					href="/login"
					className="mt-6 block text-center font-semibold text-primary text-sm underline-offset-4 hover:underline"
				>
					{t("backToLogin")}
				</Link>
			</div>
		);
	}

	const submitting = form.formState.isSubmitting;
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
						name="password"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{fields("newPassword")}</FormLabel>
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
								<FormLabel>{fields("repeatPassword")}</FormLabel>
								<FormControl>
									<PasswordInput autoComplete="new-password" {...field} />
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
			<Link
				href="/login"
				className="mt-6 block text-center font-semibold text-primary text-sm underline-offset-4 hover:underline"
			>
				{t("backToLogin")}
			</Link>
		</div>
	);
}
