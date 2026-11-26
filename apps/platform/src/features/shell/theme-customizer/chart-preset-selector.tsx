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
import { CHART_COLOR_SHADES, THEME_COLORS } from "@/features/shell/lib/themes";
export function ChartPresetSelector() {
	const { theme, setTheme } = useThemeConfig();
	const handleChartPreset = (value: string) => {
		setTheme({ ...theme, chartPreset: value });
	};
	return (
		<div className="flex flex-col gap-3">
			<Label>Cores dos gráficos</Label>
			<Select
				value={theme.chartPreset}
				onValueChange={(value) => handleChartPreset(value)}
			>
				<SelectTrigger className="w-full">
					<SelectValue placeholder="Escolha as cores" />
				</SelectTrigger>
				<SelectContent align="end">
					<SelectItem value="default">
						<div className="flex shrink-0 gap-1">
							{["0.87", "0.556", "0.439", "0.371", "0.269"].map((l) => (
								<span
									key={l}
									className="size-2 rounded-full"
									style={{ backgroundColor: `oklch(${l} 0 0)` }}
								/>
							))}
						</div>
						Default
					</SelectItem>
					{THEME_COLORS.map((color) => (
						<SelectItem key={color.value} value={color.value}>
							<div className="flex shrink-0 gap-1">
								{CHART_COLOR_SHADES.map((shade) => (
									<span
										key={shade}
										className="size-2 rounded-full"
										style={{
											backgroundColor: `var(--color-${color.value}-${shade})`,
										}}
									/>
								))}
							</div>
							{color.name}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
