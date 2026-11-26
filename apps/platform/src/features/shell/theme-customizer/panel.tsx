"use client";
import { Button } from "@offer-hub/ui/components/button";
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "@offer-hub/ui/components/drawer";
import { Palette } from "lucide-react";
import {
	ChartPresetSelector,
	ColorModeSelector,
	ContentLayoutSelector,
	DisplayFontSelector,
	FontSelector,
	PresetSelector,
	RandomThemeButton,
	ResetThemeButton,
	SidebarCollapseSelector,
	SidebarVariantSelector,
	ThemeColorSelector,
	ThemeRadiusSelector,
	ThemeScaleSelector,
} from "@/features/shell/theme-customizer/index";
export function ThemeCustomizerPanel() {
	return (
		<Drawer direction="right">
			<DrawerTrigger asChild>
				<Button
					size="icon-sm"
					variant="ghost"
					aria-label="Aparência"
					title="Aparência"
				>
					<Palette />
				</Button>
			</DrawerTrigger>
			<DrawerContent className="w-full max-w-80" overlay={false}>
				<DrawerHeader>
					<DrawerTitle>Aparência</DrawerTitle>
					<DrawerDescription>
						Ajuste cores, fontes e o menu do OfertaHub neste navegador.
					</DrawerDescription>
				</DrawerHeader>
				<div className="grid gap-4 overflow-y-auto px-4">
					<PresetSelector />
					<ThemeColorSelector />
					<ChartPresetSelector />
					<FontSelector />
					<DisplayFontSelector />
					<ThemeScaleSelector />
					<ThemeRadiusSelector />
					<ColorModeSelector />
					<ContentLayoutSelector />
					<SidebarCollapseSelector />
					<SidebarVariantSelector />
				</div>
				<DrawerFooter>
					<div className="mt-4 flex gap-2">
						<RandomThemeButton />
						<ResetThemeButton />
					</div>
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
