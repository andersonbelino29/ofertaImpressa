"use client";

import { Button } from "@offer-hub/ui/components/button";
import { MoonIcon, SunIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function AuthThemeToggle() {
	const t = useTranslations("Auth.theme");
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);
	useEffect(() => setMounted(true), []);

	if (!mounted) {
		return <div className="size-8" aria-hidden />;
	}

	const isDark = resolvedTheme === "dark";
	return (
		<Button
			type="button"
			variant="ghost"
			size="icon-sm"
			className="rounded-full text-muted-foreground hover:text-foreground"
			onClick={() => setTheme(isDark ? "light" : "dark")}
			aria-label={isDark ? t("toLight") : t("toDark")}
		>
			{isDark ? (
				<SunIcon className="size-4" />
			) : (
				<MoonIcon className="size-4" />
			)}
		</Button>
	);
}
