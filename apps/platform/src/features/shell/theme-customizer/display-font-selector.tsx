"use client";
import { Label } from "@offer-hub/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { useThemeConfig } from "@/features/shell/active-theme";
import { THEME_DISPLAY_FONTS } from "@/features/shell/lib/themes";
export function DisplayFontSelector() {
	const { theme, setTheme } = useThemeConfig();
	const handleDisplayFont = (value: string) => {
		setTheme({ ...theme, displayFont: value });
	};
	return (
		<div className="flex flex-col gap-3">
			<Label>Fonte dos títulos</Label>
			<Select
				value={theme.displayFont}
				onValueChange={(value) => handleDisplayFont(value)}
			>
				<SelectTrigger className="w-full">
					<SelectValue placeholder="Escolha uma fonte" />
				</SelectTrigger>
				<SelectContent align="end">
					<SelectItem value="default">Padrão</SelectItem>
					{THEME_DISPLAY_FONTS.map((font) => (
						<SelectItem
							key={font.value}
							value={font.value}
							style={{ fontFamily: `var(--font-${font.value})` }}
						>
							{font.name}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
