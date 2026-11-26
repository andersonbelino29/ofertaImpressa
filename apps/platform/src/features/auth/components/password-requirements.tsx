"use client";

import { cn } from "@offer-hub/ui/lib/utils";
import { Check, Circle } from "lucide-react";
import { useTranslations } from "next-intl";
import {
	PASSWORD_MIN_LENGTH,
	PASSWORD_RULE_IDS,
	passwordRuleMet,
	passwordStrength,
} from "@/features/auth/model/password";

const STRENGTH_BAR = [
	"bg-destructive",
	"bg-chart-4",
	"bg-chart-3",
	"bg-primary",
] as const;

/** Checklist and strength meter shown under a new password. */
export function PasswordRequirements({ password }: { password: string }) {
	const t = useTranslations("Auth.passwordRules");
	const strength = passwordStrength(password);
	const strengthLabel = [
		t("strengthVeryWeak"),
		t("strengthWeak"),
		t("strengthGood"),
		t("strengthStrong"),
	][strength];

	return (
		<div
			aria-live="polite"
			className="space-y-3 rounded-lg bg-muted/50 p-3.5 ring-1 ring-foreground/5"
		>
			<div className="flex items-center justify-between gap-2">
				<p className="font-medium text-foreground text-sm">{t("title")}</p>
				<span
					className={cn(
						"font-medium text-xs",
						password.length === 0
							? "text-muted-foreground"
							: strength >= 3
								? "text-primary"
								: strength === 0
									? "text-destructive"
									: "text-foreground",
					)}
				>
					{password.length === 0 ? t("pending") : strengthLabel}
				</span>
			</div>

			<div className="flex gap-1.5" aria-hidden>
				{[0, 1, 2, 3].map((index) => (
					<span
						key={index}
						className={cn(
							"h-1.5 flex-1 rounded-full bg-muted",
							password.length > 0 &&
								index <= strength &&
								STRENGTH_BAR[strength],
						)}
					/>
				))}
			</div>

			<ul className="grid gap-1.5 sm:grid-cols-2">
				{PASSWORD_RULE_IDS.map((id) => {
					const ok = passwordRuleMet(id, password);
					return (
						<li
							key={id}
							className={cn(
								"flex items-center gap-2 text-xs transition-colors",
								ok ? "text-primary" : "text-muted-foreground",
							)}
						>
							{ok ? (
								<span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/15">
									<Check className="size-3" />
								</span>
							) : (
								<span className="flex size-4 shrink-0 items-center justify-center">
									<Circle className="size-3" />
								</span>
							)}
							{t(id, { min: PASSWORD_MIN_LENGTH })}
						</li>
					);
				})}
			</ul>
		</div>
	);
}
