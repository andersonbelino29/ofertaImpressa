"use client";

import { Button } from "@offer-hub/ui/components/button";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { CREATE_ORGANIZATION_PATH, selectOrganizationPath } from "../lib/paths";
import { resolveOrganizationAccess } from "../lib/resolve-organization-access";

type GateState = "loading" | "ready" | "error";

export function OrganizationGate({ children }: { children: ReactNode }) {
	const t = useTranslations("Organization.create");
	const router = useRouter();
	const pathname = usePathname();
	const [state, setState] = useState<GateState>("loading");
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		let cancelled = false;
		async function check() {
			if (attempt < 0) return;
			setState("loading");
			const access = await resolveOrganizationAccess();
			if (cancelled) return;
			if (access.status === "ready") {
				setState("ready");
				return;
			}
			if (access.status === "none") {
				router.replace(CREATE_ORGANIZATION_PATH);
				return;
			}
			if (access.status === "needs_select") {
				const returnTo =
					pathname && !pathname.includes("/select-organization")
						? pathname
						: null;
				router.replace(selectOrganizationPath(returnTo));
				return;
			}
			setState("error");
		}
		void check();
		return () => {
			cancelled = true;
		};
	}, [router, attempt, pathname]);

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
