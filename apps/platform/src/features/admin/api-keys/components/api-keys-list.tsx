"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { KeyRound, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { formatDate } from "@/features/admin/members/model/members";
import { ScreenError } from "@/features/shell/states/screen-state";
import { useApiKeys, useRevokeApiKey } from "../api/hooks";
import {
	type ApiKey,
	keyProfile,
	maskedKey,
	sortKeys,
} from "../model/api-keys";

/** Keys of the organization, newest first, each with "Revogar". */
export function ApiKeysList({
	organizationId,
	canCreate,
	canRevoke,
	onCreate,
}: {
	organizationId: string | undefined;
	canCreate: boolean;
	canRevoke: boolean;
	onCreate: () => void;
}) {
	const t = useTranslations("ApiKeys.list");
	const profiles = useTranslations("ApiKeys.profiles");
	const keys = useApiKeys(organizationId);
	const revoke = useRevokeApiKey();
	const [revoking, setRevoking] = useState<ApiKey | null>(null);

	async function confirmRevoke() {
		if (!revoking) return;
		try {
			await revoke.mutateAsync(revoking.id);
			toast.success(t("revoked", { name: revoking.name ?? "" }));
			setRevoking(null);
		} catch {
			toast.error(t("revokeError"));
		}
	}

	if (keys.isError) {
		return (
			<ScreenError error={keys.error} onRetry={() => void keys.refetch()} />
		);
	}

	return (
		<section className="rounded-xl bg-card shadow-sm ring-1 ring-foreground/10">
			<div className="border-b p-4 sm:p-5">
				<h2 className="font-heading font-semibold text-lg">{t("title")}</h2>
				<p className="text-muted-foreground text-sm">{t("description")}</p>
			</div>
			{keys.isPending ? (
				<div className="space-y-3 p-5">
					{[0, 1].map((row) => (
						<Skeleton key={row} className="h-12 w-full" />
					))}
				</div>
			) : (keys.data ?? []).length === 0 ? (
				<EmptyState
					icon={<KeyRound />}
					title={t("emptyTitle")}
					description={t("emptyDescription")}
					actions={
						canCreate ? (
							<Button onClick={onCreate}>
								<Plus data-icon="inline-start" />
								{t("create")}
							</Button>
						) : null
					}
				/>
			) : (
				<ul className="divide-y">
					{sortKeys(keys.data ?? []).map((key) => (
						<li
							key={key.id}
							className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5"
						>
							<span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
								<KeyRound className="size-4" />
							</span>
							<div className="min-w-0 flex-1">
								<p className="truncate font-medium text-sm">{key.name}</p>
								<p className="truncate font-mono text-muted-foreground text-xs">
									{maskedKey(key)}
								</p>
							</div>
							<Badge variant="secondary">
								{profiles(`${keyProfile(key)}.label`)}
							</Badge>
							<div className="text-muted-foreground text-xs sm:w-40 sm:text-right">
								<p>{t("createdAt", { date: formatDate(key.createdAt) })}</p>
								<p>
									{key.lastRequest
										? t("lastUsed", { date: formatDate(key.lastRequest) })
										: t("neverUsed")}
								</p>
							</div>
							{canRevoke ? (
								<Button
									variant="ghost"
									size="sm"
									className="text-destructive hover:text-destructive"
									onClick={() => setRevoking(key)}
								>
									{t("revoke")}
								</Button>
							) : null}
						</li>
					))}
				</ul>
			)}
			<ConfirmDialog
				open={revoking !== null}
				onOpenChange={(open) => {
					if (!open) setRevoking(null);
				}}
				title={t("revokeTitle", { name: revoking?.name ?? "" })}
				description={t("revokeDescription")}
				confirmLabel={t("revoke")}
				cancelLabel={t("cancel")}
				variant="destructive"
				pending={revoke.isPending}
				onConfirm={() => void confirmRevoke()}
			/>
		</section>
	);
}
