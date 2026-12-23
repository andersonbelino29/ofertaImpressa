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
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import {
	AuthAlert,
	AuthCardHeader,
} from "@/features/auth/components/auth-card-chrome";
import {
	clearPendingSignup,
	readPendingSignup,
} from "@/features/auth/model/pending-signup";
import { whatsappDigits } from "@/features/auth/model/sign-up";
import { createMarketOrganization } from "@/features/shell/company/lib/create-market-organization";
import {
	APP_HOME_PATH,
	CREATE_ORGANIZATION_PATH,
} from "@/features/shell/company/lib/paths";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

type Values = { code: string };

/**
 * After sign-up: the user enters the 6-digit OTP e-mailed by Better Auth's
 * emailOTP plugin, then we create the market organization and open the panel.
 */
export function ActivateForm({ email }: { email: string }) {
	const t = useTranslations("Auth.activate");
	const errors = useTranslations("Auth.errors");
	const router = useRouter();
	const [failure, setFailure] = useState<string | null>(null);
	const [resending, setResending] = useState(false);

	const schema = useMemo(
		() =>
			z.object({
				code: z
					.string()
					.trim()
					.regex(/^\d{6}$/, t("invalidCode")),
			}),
		[t],
	);
	const form = useForm<Values>({
		resolver: zodResolver(schema),
		defaultValues: { code: "" },
		mode: "onTouched",
	});

	async function onSubmit(values: Values) {
		setFailure(null);
		const { error } = await authClient.emailOtp.verifyEmail({
			email,
			otp: values.code.trim(),
		});
		if (error) {
			setFailure(errors("activationFailed"));
			return;
		}
		const pending = readPendingSignup();
		try {
			if (pending?.marketName) {
				await createMarketOrganization({
					name: pending.marketName,
					metadata: {
						whatsapp: whatsappDigits(pending.whatsapp ?? ""),
					},
				});
			}
		} catch {
			toast.error(errors("organizationFailed"));
			clearPendingSignup();
			router.push(CREATE_ORGANIZATION_PATH);
			return;
		}
		clearPendingSignup();
		toast.success(t("toastSuccess"));
		router.push(APP_HOME_PATH);
	}

	async function resend() {
		setResending(true);
		setFailure(null);
		const { error } = await authClient.emailOtp.sendVerificationOtp({
			email,
			type: "email-verification",
		});
		setResending(false);
		if (error) {
			setFailure(errors("generic"));
			return;
		}
		toast.success(t("resent"));
	}

	const { isSubmitting, isValid } = form.formState;

	if (!email) {
		return (
			<div>
				<AuthCardHeader
					badge={t("badge")}
					title={t("title")}
					description={t("missingEmail")}
				/>
				<p className="mt-4 text-center text-muted-foreground text-sm">
					<Link href="/register" className="underline-offset-4 hover:underline">
						{t("missingEmail")}
					</Link>
				</p>
			</div>
		);
	}

	return (
		<div>
			<AuthCardHeader
				badge={t("badge")}
				title={t("title")}
				description={t("description", { email })}
			/>
			{failure ? <AuthAlert>{failure}</AuthAlert> : null}
			<Form {...form}>
				<form
					onSubmit={form.handleSubmit(onSubmit)}
					className="flex flex-col gap-4"
				>
					<FormField
						control={form.control}
						name="code"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t("code")}</FormLabel>
								<FormControl>
									<Input
										{...field}
										inputMode="numeric"
										autoComplete="one-time-code"
										maxLength={6}
										placeholder="000000"
										className="text-center font-mono text-lg tracking-[0.3em]"
									/>
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<Button type="submit" disabled={!isValid || isSubmitting}>
						{isSubmitting ? t("submitting") : t("submit")}
					</Button>
					<Button
						type="button"
						variant="ghost"
						disabled={resending}
						onClick={() => void resend()}
					>
						{resending ? t("resending") : t("resend")}
					</Button>
				</form>
			</Form>
			<p className="mt-4 text-center text-muted-foreground text-sm">
				<Link href="/register" className="underline-offset-4 hover:underline">
					{t("missingEmail")}
				</Link>
			</p>
		</div>
	);
}
