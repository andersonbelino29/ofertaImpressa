"use client";

import { Button } from "@offer-hub/ui/components/button";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { CREATE_ORGANIZATION_PATH } from "../lib/paths";

type GateState = "loading" | "ready" | "error";

export function OrganizationGate({ children }: { children: ReactNode }) {
	const t = useTranslations("Organization.create");
	const router = useRouter();
	const [state, setState] = useState<GateState>("loading");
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
			if (!first) {
				router.replace(CREATE_ORGANIZATION_PATH);
				return;
			}
			const session = await authClient.getSession();
			if (cancelled) return;
			if (!session.data?.session.activeOrganizationId) {
				await authClient.organization.setActive({ organizationId: first.id });
			}
			if (!cancelled) setState("ready");
		}
		void check();
		return () => {
			cancelled = true;
		};
	}, [router, attempt]);

	if (state === "ready") return children;

	return (
		<div className="flex min-h-dvh items-center justify-center bg-background px-6">
			{state === "error" ? (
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
			) : (
				<p className="text-muted-foreground text-sm">{t("loading")}</p>
			)}
		</div>
	);
}
