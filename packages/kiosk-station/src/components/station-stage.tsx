"use client";

import type { ReactNode } from "react";
import type { KioskTheme } from "../model/theme";
import { KioskFrame } from "./kiosk-screen";

/**
 * Full-screen page with the 9:16 Totem screen as large as the viewport allows
 * (the monitor of a physical Totem is in portrait; a landscape screen gets
 * side bars in the brand color).
 */
export function StationStage({
	theme,
	children,
}: {
	theme: KioskTheme;
	children: ReactNode;
}) {
	return (
		<main
			className="grid h-dvh w-screen place-items-center overflow-hidden"
			style={{ background: theme.background }}
		>
			<div
				style={{
					height: "min(100dvh, calc(100vw * 16 / 9))",
					width: "min(100vw, calc(100dvh * 0.5625))",
				}}
			>
				<KioskFrame theme={theme} bezel={false} className="size-full">
					{children}
				</KioskFrame>
			</div>
		</main>
	);
}
