"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Store } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
	AuthAlert,
	AuthCardHeader,
} from "@/features/auth/components/auth-card-chrome";
import { safeCallbackUrl } from "@/features/auth/forms/sign-in-form";
import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { APP_HOME_PATH, CREATE_ORGANIZATION_PATH } from "../lib/paths";

type OrganizationItem = {
	id: string;
	name: string;
	slug: string;
};

type ScreenState = "loading" | "ready" | "error";

async function listOrganizationsWithRetry() {
	const first = await authClient.organization.list();
	if (!first.error) return first;
	// Cookie from sign-in can lag one tick behind the first authenticated call.
	await new Promise((resolve) => window.setTimeout(resolve, 200));
	return authClient.organization.list();
}

export function SelectOrganizationScreen() {
	const t = useTranslations("Organization.select");
	const router = useRouter();
	const searchParams = useSearchParams();
	const [state, setState] = useState<ScreenState>("loading");
	const [attempt, setAttempt] = useState(0);
	const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
	const [pendingId, setPendingId] = useState<string | null>(null);
	const [failure, setFailure] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		async function load() {
			if (attempt < 0) return;
			setState("loading");
			setFailure(null);
			const listed = await listOrganizationsWithRetry();
			if (cancelled) return;
			if (listed.error) {
				setState("error");
				return;
			}
			const next = listed.data ?? [];
			if (next.length === 0) {
				router.replace(CREATE_ORGANIZATION_PATH);
				return;
			}
			setOrganizations(next);
			setState("ready");
		}
		void load();
		return () => {
			cancelled = true;
		};
	}, [router, attempt]);

	async function selectOrganization(organizationId: string) {
		setFailure(null);
		setPendingId(organizationId);
		const result = await authClient.organization.setActive({ organizationId });
		setPendingId(null);
		if (result.error) {
			setFailure(result.error.message || t("selectError"));
			return;
		}
		const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));
		router.replace((callbackUrl ?? APP_HOME_PATH) as never);
	}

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
			{failure ? (
				<div className="mb-4">
					<AuthAlert>{failure}</AuthAlert>
				</div>
			) : null}
			<ul className="space-y-2">
				{organizations.map((organization) => {
					const pending = pendingId === organization.id;
					return (
						<li key={organization.id}>
							<Button
								type="button"
								variant="outline"
								disabled={pendingId !== null}
								onClick={() => void selectOrganization(organization.id)}
								className="flex h-auto w-full items-center justify-start gap-3 px-3 py-3 text-left"
							>
								<span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
									<Store className="size-4" />
								</span>
								<span className="min-w-0 flex-1 truncate font-medium">
									{organization.name}
								</span>
								<span className="text-muted-foreground text-xs uppercase tracking-wide">
									{pending ? t("selecting") : t("select")}
								</span>
							</Button>
						</li>
					);
				})}
			</ul>
		</div>
	);
}
