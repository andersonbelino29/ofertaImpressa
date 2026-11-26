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
import { THEME_COLORS } from "@/features/shell/lib/themes";
export function ThemeColorSelector() {
	const { theme, setTheme } = useThemeConfig();
	const handleColor = (value: string) => {
		setTheme({ ...theme, color: value });
	};
	return (
		<div className="flex flex-col gap-3">
			<Label>Cor de destaque</Label>
			<Select value={theme.color} onValueChange={(value) => handleColor(value)}>
				<SelectTrigger className="w-full">
					<SelectValue placeholder="Escolha uma cor" />
				</SelectTrigger>
				<SelectContent align="end">
					<SelectItem value="default">
						<span
							className="size-2 shrink-0 rounded-full"
							style={{ backgroundColor: "oklch(0.205 0 0)" }}
						/>
						Default
					</SelectItem>
					{THEME_COLORS.map((color) => (
						<SelectItem key={color.value} value={color.value}>
							<span
								className="size-2 shrink-0 rounded-full"
								style={{ backgroundColor: `var(--color-${color.value}-600)` }}
							/>
							{color.name}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
