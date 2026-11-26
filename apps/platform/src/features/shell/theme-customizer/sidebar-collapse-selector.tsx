"use client";
import { Label } from "@offer-hub/ui/components/label";
import { useSidebar } from "@offer-hub/ui/components/sidebar";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@offer-hub/ui/components/toggle-group";
import { useThemeConfig } from "@/features/shell/active-theme";
export function SidebarCollapseSelector() {
	const { state, setOpen } = useSidebar();
	const { theme, setTheme } = useThemeConfig();
	const handleValueChange = (value: string) => {
		if (!value) return;
		if (value === "expanded") {
			setOpen(true);
			return;
		}
		setTheme({ ...theme, sidebarCollapsible: value });
		setOpen(false);
	};
	return (
		<div className="hidden flex-col gap-3 lg:flex">
			<Label>Menu recolhido</Label>
			<ToggleGroup
				className="w-full"
				type="single"
				value={state === "collapsed" ? theme.sidebarCollapsible : "expanded"}
				onValueChange={handleValueChange}
			>
				<ToggleGroupItem variant="outline" className="grow" value="expanded">
					Expandido
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="icon">
					Ícones
				</ToggleGroupItem>
				<ToggleGroupItem variant="outline" className="grow" value="offcanvas">
					Oculto
				</ToggleGroupItem>
			</ToggleGroup>
		</div>
	);
}
