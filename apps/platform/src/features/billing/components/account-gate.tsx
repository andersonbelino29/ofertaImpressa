"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Spinner } from "@offer-hub/ui/components/spinner";
import { Clock3, LockKeyhole, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Logo } from "@/features/shell/logo";
import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { useAccount } from "../api/account-api";
import { blockedMessage, trialBanner } from "../model/account";

function SignOutButton() {
	const t = useTranslations("Account.gate");
	const router = useRouter();
	return (
		<Button
			variant="outline"
			className="w-full"
			onClick={() =>
				void authClient
					.signOut({ fetchOptions: { onSuccess: () => router.push("/login") } })
					.catch(() => toast.error(t("signOutError")))
			}
		>
			<LogOut />
			{t("signOut")}
		</Button>
	);
}

/**
 * Blocks the panel when the account has no access (free trial over,
 * suspended, canceled) and shows the remaining trial days. When `/v1/account`
 * fails the panel opens anyway: the API enforces access.
 */
export function AccountGate({ children }: { children: ReactNode }) {
	const t = useTranslations("Account.gate");
	const account = useAccount();

	if (account.isPending)
		return (
			<div
				role="status"
				className="flex min-h-[60vh] items-center justify-center gap-2 text-muted-foreground text-sm"
			>
				<Spinner />
				{t("checking")}
			</div>
		);

	const data = account.data;
	if (data && !data.hasAccess)
		return (
			<div className="flex min-h-dvh items-center justify-center bg-linear-to-br from-secondary via-background to-background p-4">
				<div
					role="alert"
					className="flex w-full max-w-md flex-col items-center gap-5 rounded-2xl bg-card p-6 text-center shadow-lg ring-1 ring-foreground/10 sm:p-8"
				>
					<Logo className="h-9" />
					<span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
						<LockKeyhole className="size-6" />
					</span>
					<div className="flex flex-col gap-2">
						<h1 className="font-heading font-semibold text-xl">
							{t("blockedTitle")}
						</h1>
						<p className="text-muted-foreground text-sm leading-relaxed">
							{blockedMessage(data)}
						</p>
					</div>
					<SignOutButton />
				</div>
			</div>
		);

	const banner = data ? trialBanner(data) : null;
	return (
		<>
			{banner ? (
				<div
					role="status"
					className="flex items-center justify-center gap-2 bg-secondary px-4 py-1.5 text-center font-medium text-secondary-foreground text-xs"
				>
					<Clock3 className="size-3.5 shrink-0" />
					{banner}
				</div>
			) : null}
			{children}
		</>
	);
}
