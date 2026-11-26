"use client";
import { Label } from "@offer-hub/ui/components/label";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@offer-hub/ui/components/toggle-group";
import { useThemeConfig } from "@/features/shell/active-theme";
export function SidebarVariantSelector() {
	const { theme, setTheme } = useThemeConfig();
	const handleValueChange = (value: string) => {
		if (!value) return;
		setTheme({ ...theme, sidebarVariant: value });
	};
	return (
		<div className="hidden flex-col gap-3 lg:flex">
			<Label>Estilo do menu</Label>
			<ToggleGroup
				className="w-full"
				type="single"
				value={theme.sidebarVariant}
				onValueChange={handleValueChange}
			>
				<ToggleGroupItem variant="outline" className="grow" value="inset">
					Embutido
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="sidebar">
					Lateral
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="floating">
					Flutuante
				</ToggleGroupItem>
			</ToggleGroup>
		</div>
	);
}
