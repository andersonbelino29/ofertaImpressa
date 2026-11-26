"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { Plus, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { ForbiddenState } from "@/features/shell/states/screen-state";
import { ApiKeysList } from "../components/api-keys-list";
import { CreateApiKeyDialog } from "../components/create-api-key-dialog";
import { API_KEY_HEADER } from "../model/api-keys";

/** Administração › Chaves de API: integrations (ERP, BI) acting on the market. */
export function ApiKeysPage() {
	const t = useTranslations("ApiKeys.page");
	const { me, can, isLoading } = usePermissions();
	const [creating, setCreating] = useState(false);

	if (isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
	if (!can("apiKey:read")) return <ForbiddenState />;
	const canCreate = can("apiKey:create") && me?.kind === "user";

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				eyebrow={t("eyebrow")}
				title={t("title")}
				description={t("description")}
				actions={
					canCreate ? (
						<Button onClick={() => setCreating(true)}>
							<Plus data-icon="inline-start" />
							{t("create")}
						</Button>
					) : null
				}
			/>
			<div className="flex items-start gap-3 rounded-xl bg-primary/5 p-4 text-sm ring-1 ring-primary/15">
				<ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
				<p className="text-muted-foreground">
					{t.rich("usage", {
						header: API_KEY_HEADER,
						code: (chunks) => (
							<code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground text-xs">
								{chunks}
							</code>
						),
					})}
				</p>
			</div>
			<ApiKeysList
				organizationId={me?.organizationId}
				canCreate={canCreate}
				canRevoke={can("apiKey:delete")}
				onCreate={() => setCreating(true)}
			/>
			<CreateApiKeyDialog open={creating} onOpenChange={setCreating} />
		</div>
	);
}
