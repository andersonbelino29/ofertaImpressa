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
import {
	DEFAULT_THEME,
	THEMES,
	type ThemeType,
} from "@/features/shell/lib/themes";
export function PresetSelector() {
	const { theme, setTheme } = useThemeConfig();
	const handlePreset = (value: string) => {
		setTheme({
			...theme,
			...DEFAULT_THEME,
			preset: value as ThemeType["preset"],
		});
	};
	return (
		<div className="flex flex-col gap-3">
			<Label>Tema</Label>
			<Select
				value={theme.preset}
				onValueChange={(value) => handlePreset(value)}
			>
				<SelectTrigger className="w-full">
					<SelectValue placeholder="Escolha um tema" />
				</SelectTrigger>
				<SelectContent align="end">
					{THEMES.map((theme) => (
						<SelectItem key={theme.name} value={theme.value}>
							<div className="flex shrink-0 gap-1">
								{theme.colors.map((color, key) => (
									<span
										key={key}
										className="size-2 rounded-full"
										style={{ backgroundColor: color }}
									/>
								))}
							</div>
							{theme.name}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
