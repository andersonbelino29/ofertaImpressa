"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	type ErrorCode,
	ErrorState,
} from "@offer-hub/ui/components/error-state";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Link } from "@/i18n/navigation";

type StatusScreenProps = {
	code: ErrorCode;
	reset?: () => void;
};

export function StatusScreen({ code, reset }: StatusScreenProps) {
	const t = useTranslations("Status");
	const title = t(`${code}.title`);

	useEffect(() => {
		document.title = `OfertaHub - ${title}`;
	}, [title]);

	return (
		<ErrorState
			code={code}
			title={title}
			description={t(`${code}.description`)}
			actions={
				<>
					{reset ? (
						<Button type="button" onClick={reset}>
							{t("retry")}
						</Button>
					) : null}
					<Button variant={reset ? "outline" : "default"} asChild>
						<Link href="/dashboard">{t("home")}</Link>
					</Button>
				</>
			}
		/>
	);
}
