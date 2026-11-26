"use client";
import { Label } from "@offer-hub/ui/components/label";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@offer-hub/ui/components/toggle-group";
import { useTheme } from "next-themes";
export function ColorModeSelector() {
	const { theme, setTheme } = useTheme();
	return (
		<div className="flex flex-col gap-3">
			<Label htmlFor="roundedCorner">Modo de cor</Label>
			<ToggleGroup
				className="w-full"
				value={theme}
				type="single"
				onValueChange={(value) => setTheme(value)}
			>
				<ToggleGroupItem variant="outline" className="grow" value="light">
					Claro
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="dark">
					Escuro
				</ToggleGroupItem>
			</ToggleGroup>
		</div>
	);
}
