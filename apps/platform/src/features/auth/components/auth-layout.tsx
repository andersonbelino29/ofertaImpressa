import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { AuthLanguageSwitcher } from "@/features/auth/components/auth-language-switcher";
import { AuthThemeToggle } from "@/features/auth/components/auth-theme-toggle";
import { TotemShowcase } from "@/features/auth/components/totem-showcase";
import { Logo } from "@/features/shell/logo";
import { Link } from "@/i18n/navigation";

/**
 * Login, cadastro, recuperar senha and the first organization: the form on
 * the left, the Totem printing the offers of the day on the right (≥ lg).
 * Phones get a single column.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
	const t = useTranslations("AuthShell");

	return (
		<div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
			<div className="relative isolate flex min-w-0 flex-col px-4 py-4 sm:px-8 sm:py-6">
				<div
					aria-hidden
					className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 bg-linear-to-b from-primary/10 to-transparent"
				/>
				<header className="flex items-center justify-between gap-4">
					<Link
						href="/login"
						className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<Logo alt="OfertaHub" className="text-[1.35rem]" />
					</Link>
					<div className="flex items-center gap-1">
						<AuthLanguageSwitcher />
						<AuthThemeToggle />
					</div>
				</header>

				<main className="flex flex-1 items-center justify-center py-8 sm:py-12">
					<div className="w-full max-w-[440px] rounded-2xl bg-card px-5 py-7 text-card-foreground shadow-[0_24px_60px_-28px_color-mix(in_oklab,var(--primary)_35%,transparent)] ring-1 ring-foreground/10 sm:px-8 sm:py-9">
						{children}
					</div>
				</main>

				<footer className="flex flex-col gap-1 text-center text-muted-foreground text-xs sm:flex-row sm:justify-between sm:text-left">
					<span>{t("tagline")}</span>
					<span>{t("copyright")}</span>
				</footer>
			</div>
			<TotemShowcase className="hidden lg:flex" />
		</div>
	);
}
