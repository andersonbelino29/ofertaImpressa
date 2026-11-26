import type { ReactNode } from "react";

/** Totem station: full screen, no sidebar and no admin session gate. */
export default function StationLayout({
	children,
}: Readonly<{ children: ReactNode }>) {
	return (
		<div className="min-h-dvh w-full overflow-hidden bg-[#08160e] text-white">
			{children}
		</div>
	);
}
