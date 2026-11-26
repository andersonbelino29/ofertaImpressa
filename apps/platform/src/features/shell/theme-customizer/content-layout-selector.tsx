"use client";
import { Label } from "@offer-hub/ui/components/label";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@offer-hub/ui/components/toggle-group";
import { useThemeConfig } from "@/features/shell/active-theme";
import type { ThemeType } from "@/features/shell/lib/themes";
export function ContentLayoutSelector() {
	const { theme, setTheme } = useThemeConfig();
	return (
		<div className="hidden flex-col gap-3 lg:flex">
			<Label>Largura do conteúdo</Label>
			<ToggleGroup
				className="w-full"
				value={theme.contentLayout}
				type="single"
				onValueChange={(value) =>
					setTheme({
						...theme,
						contentLayout: value as ThemeType["contentLayout"],
					})
				}
			>
				<ToggleGroupItem variant="outline" className="grow" value="full">
					Inteira
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="centered">
					Centralizada
				</ToggleGroupItem>
			</ToggleGroup>
		</div>
	);
}
