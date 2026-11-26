"use client";
import { Label } from "@offer-hub/ui/components/label";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@offer-hub/ui/components/toggle-group";
import { BanIcon } from "lucide-react";
import { useThemeConfig } from "@/features/shell/active-theme";
import type { ThemeType } from "@/features/shell/lib/themes";
export function ThemeRadiusSelector() {
	const { theme, setTheme } = useThemeConfig();
	return (
		<div className="flex flex-col gap-3">
			<Label htmlFor="roundedCorner">Arredondamento</Label>
			<ToggleGroup
				className="w-full"
				value={theme.radius}
				type="single"
				onValueChange={(value) =>
					setTheme({ ...theme, radius: value as ThemeType["radius"] })
				}
			>
				<ToggleGroupItem variant="outline" className="grow" value="none">
					<BanIcon />
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="sm">
					SM
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="md">
					MD
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="lg">
					LG
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="xl">
					XL
				</ToggleGroupItem>
			</ToggleGroup>
		</div>
	);
}
