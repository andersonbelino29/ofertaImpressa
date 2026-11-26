"use client";
import { Label } from "@offer-hub/ui/components/label";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@offer-hub/ui/components/toggle-group";
import { BanIcon } from "lucide-react";
import { useThemeConfig } from "@/features/shell/active-theme";
import type { ThemeType } from "@/features/shell/lib/themes";
export function ThemeScaleSelector() {
	const { theme, setTheme } = useThemeConfig();
	return (
		<div className="flex flex-col gap-3">
			<Label htmlFor="roundedCorner">Escala</Label>
			<div>
				<ToggleGroup
					className="w-full"
					value={theme.scale}
					type="single"
					onValueChange={(value) =>
						setTheme({ ...theme, scale: value as ThemeType["scale"] })
					}
				>
					<ToggleGroupItem variant="outline" className="grow" value="none">
						<BanIcon />
					</ToggleGroupItem>
					<ToggleGroupItem variant="outline" className="grow" value="sm">
						XS
					</ToggleGroupItem>
					<ToggleGroupItem variant="outline" className="grow" value="lg">
						LG
					</ToggleGroupItem>
				</ToggleGroup>
			</div>
		</div>
	);
}
