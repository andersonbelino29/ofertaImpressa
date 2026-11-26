"use client";
import { Button } from "@offer-hub/ui/components/button";
import { useSidebar } from "@offer-hub/ui/components/sidebar";
import { useTheme } from "next-themes";
import { useThemeConfig } from "@/features/shell/active-theme";
import { DEFAULT_THEME } from "@/features/shell/lib/themes";
export function ResetThemeButton() {
	const { setTheme } = useThemeConfig();
	const { setTheme: setColorSchema } = useTheme();
	const { setOpen } = useSidebar();
	const resetThemeHandle = () => {
		setColorSchema("light");
		setOpen(true);
		setTheme(DEFAULT_THEME);
	};
	return (
		<Button className="flex-1" onClick={resetThemeHandle}>
			Restaurar padrão
		</Button>
	);
}
