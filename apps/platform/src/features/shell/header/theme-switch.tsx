"use client";

import { Button } from "@offer-hub/ui/components/button";
import { MoonIcon, SunIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export default function ThemeSwitch() {
	const t = useTranslations("Auth.theme");
	const [mounted, setMounted] = useState(false);
	const { resolvedTheme, setTheme } = useTheme();
	useEffect(() => {
		setMounted(true);
	}, []);
	const isDark = mounted && resolvedTheme === "dark";
	const label = isDark ? t("toLight") : t("toDark");
	return (
		<Button
			size="icon-sm"
			variant="ghost"
			disabled={!mounted}
			aria-label={label}
			title={label}
			onClick={() => setTheme(isDark ? "light" : "dark")}
		>
			{isDark ? <SunIcon /> : <MoonIcon />}
		</Button>
	);
}
