"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ErrorState } from "@offer-hub/ui/components/error-state";
import { useTranslations } from "next-intl";
import { ApiError } from "@/lib/api/api-error";

/** Whole-screen failure: 403 when the API says so, otherwise a retryable error. */
export function ScreenError({
	error,
	onRetry,
}: {
	error: unknown;
	onRetry?: () => void;
}) {
	const t = useTranslations("Common");
	if (error instanceof ApiError && error.isForbidden) {
		return (
			<ErrorState
				code="403"
				title={t("forbidden.title")}
				description={t("forbidden.description")}
			/>
		);
	}
	const supportCode = error instanceof ApiError ? error.supportCode : "";
	return (
		<ErrorState
			code="500"
			title={t("loadError.title")}
			description={
				<>
					{t("loadError.description")}
					{supportCode ? (
						<span className="mt-2 block font-mono text-xs">{supportCode}</span>
					) : null}
				</>
			}
			actions={
				onRetry ? (
					<Button variant="outline" onClick={onRetry}>
						{t("loadError.retry")}
					</Button>
				) : undefined
			}
		/>
	);
}

/** Shown instead of a screen the caller has no permission for. */
export function ForbiddenState() {
	const t = useTranslations("Common");
	return (
		<ErrorState
			code="403"
			title={t("forbidden.title")}
			description={t("forbidden.description")}
		/>
	);
}
