"use client";

import { Button } from "@offer-hub/ui/components/button";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AuthCardHeader } from "@/features/auth/components/auth-card-chrome";
import { CreateOrganizationForm } from "@/features/shell/company/forms/create-organization-form";
import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { APP_HOME_PATH } from "../lib/paths";

type ScreenState = "loading" | "ready" | "error";

export function CreateOrganizationScreen() {
	const t = useTranslations("Organization.create");
	const router = useRouter();
	const [state, setState] = useState<ScreenState>("loading");
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		let cancelled = false;
		async function check() {
			if (attempt < 0) return;
			setState("loading");
			const listed = await authClient.organization.list();
			if (cancelled) return;
			if (listed.error) {
				setState("error");
				return;
			}
			const organizations = listed.data ?? [];
			const first = organizations[0];
			if (first) {
				const session = await authClient.getSession();
				if (!session.data?.session.activeOrganizationId) {
					await authClient.organization.setActive({
						organizationId: first.id,
					});
				}
				if (!cancelled) router.replace(APP_HOME_PATH);
				return;
			}
			setState("ready");
		}
		void check();
		return () => {
			cancelled = true;
		};
	}, [router, attempt]);

	if (state === "loading") {
		return (
			<p className="text-center text-muted-foreground text-sm">
				{t("loading")}
			</p>
		);
	}

	if (state === "error") {
		return (
			<div className="space-y-4 text-center">
				<p className="text-muted-foreground text-sm">{t("checkError")}</p>
				<Button
					type="button"
					variant="outline"
					onClick={() => setAttempt((value) => value + 1)}
				>
					{t("retry")}
				</Button>
			</div>
		);
	}

	return (
		<div>
			<AuthCardHeader
				badge={t("badge")}
				title={t("title")}
				description={t("description")}
			/>
			<CreateOrganizationForm />
		</div>
	);
}
