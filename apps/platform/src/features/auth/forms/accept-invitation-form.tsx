"use client";

import { Button } from "@offer-hub/ui/components/button";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
	AuthAlert,
	AuthCardHeader,
	AuthSuccess,
} from "@/features/auth/components/auth-card-chrome";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

type State = "idle" | "busy" | "accepted" | "rejected" | "error";

/**
 * Opened from the invitation e-mail. Signed in: accept (joins the market and
 * makes it active) or decline. Signed out: sign in / sign up and come back.
 */
export function AcceptInvitationForm({
	invitationId,
}: {
	invitationId: string;
}) {
	const t = useTranslations("Auth.invitation");
	const router = useRouter();
	const session = authClient.useSession();
	const [state, setState] = useState<State>("idle");
	const back = `/accept-invitation/${invitationId}`;

	async function accept() {
		setState("busy");
		const { data, error } = await authClient.organization.acceptInvitation({
			invitationId,
		});
		if (error || !data) return setState("error");
		const organizationId = (data as { member?: { organizationId?: string } })
			.member?.organizationId;
		if (organizationId)
			await authClient.organization.setActive({ organizationId });
		setState("accepted");
	}

	async function reject() {
		setState("busy");
		const { error } = await authClient.organization.rejectInvitation({
			invitationId,
		});
		setState(error ? "error" : "rejected");
	}

	if (state === "accepted") {
		return (
			<AuthSuccess
				title={t("acceptedTitle")}
				actions={
					<Button
						className="h-11 w-full"
						onClick={() => router.push("/dashboard")}
					>
						{t("goToPanel")}
					</Button>
				}
			>
				<p>{t("acceptedText")}</p>
			</AuthSuccess>
		);
	}

	return (
		<div>
			<AuthCardHeader
				badge={t("badge")}
				title={t("title")}
				description={t("description")}
			/>
			{state === "error" ? <AuthAlert>{t("error")}</AuthAlert> : null}
			{state === "rejected" ? (
				<p className="text-muted-foreground text-sm">{t("rejected")}</p>
			) : session.isPending ? null : session.data ? (
				<div className="mt-4 flex flex-col gap-2">
					<Button
						className="h-11 w-full"
						disabled={state === "busy"}
						onClick={() => void accept()}
					>
						{state === "busy" ? t("accepting") : t("accept")}
					</Button>
					<Button
						variant="ghost"
						disabled={state === "busy"}
						onClick={() => void reject()}
					>
						{t("reject")}
					</Button>
				</div>
			) : (
				<div className="mt-4 flex flex-col gap-3">
					<p className="text-muted-foreground text-sm">{t("signedOut")}</p>
					<div className="grid grid-cols-2 gap-2">
						<Button asChild>
							<Link href={{ pathname: "/login", query: { callbackUrl: back } }}>
								{t("login")}
							</Link>
						</Button>
						<Button asChild variant="outline">
							<Link
								href={{ pathname: "/register", query: { callbackUrl: back } }}
							>
								{t("register")}
							</Link>
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}
