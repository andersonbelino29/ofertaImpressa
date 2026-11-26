"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { toast } from "sonner";
import { ApiError } from "./api-error";

const KNOWN_CODES = new Set([
	"unauthenticated",
	"forbidden",
	"not_found",
	"conflict",
	"invalid_transition",
	"invalid_input",
	"rate_limited",
	"internal",
	"network_error",
]);

/**
 * Error toast with the server's `fix` and a **support code**
 * (`requestId · traceId`) the user can copy and send to support.
 */
export function useApiErrorToast() {
	const t = useTranslations("ApiErrors");
	return useCallback(
		(error: unknown) => {
			const apiError =
				error instanceof ApiError
					? error
					: new ApiError({
							code: "internal",
							title: String(error),
							status: 500,
						});
			const title = KNOWN_CODES.has(apiError.code)
				? t(`codes.${apiError.code}`)
				: apiError.message;
			const code = apiError.supportCode;
			toast.error(title, {
				description: [apiError.fix, code ? t("supportCode", { code }) : null]
					.filter(Boolean)
					.join(" — "),
				action: code
					? {
							label: t("copy"),
							onClick: () => {
								void navigator.clipboard?.writeText(code);
							},
						}
					: undefined,
			});
		},
		[t],
	);
}
