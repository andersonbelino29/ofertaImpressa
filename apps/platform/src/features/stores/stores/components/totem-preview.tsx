"use client";

import {
	KioskFrame,
	KioskHome,
	type KioskLayoutLook,
	kioskTheme,
} from "@offer-hub/kiosk-station";
import { DEFAULT_LAYOUT } from "@offer-hub/kiosks";

/**
 * Same HOME surface as the physical Totem / layout editor — only store brand
 * colors (and logo) vary. Texts fall back to the shared defaults.
 */
export function TotemPreview({
	name,
	logoUrl,
	primaryColor,
	secondaryColor,
	title = DEFAULT_LAYOUT.title,
	message = DEFAULT_LAYOUT.message,
	button = DEFAULT_LAYOUT.buttonLabel,
	caption,
}: {
	name: string;
	logoUrl: string | null;
	primaryColor: string;
	secondaryColor: string;
	title?: string;
	message?: string;
	button?: string;
	caption?: string;
}) {
	const layout: KioskLayoutLook = {
		style: "classic",
		title,
		message,
		buttonLabel: button,
		primaryColor,
		secondaryColor,
		logoUrl,
	};

	return (
		<figure
			className="mx-auto flex w-full max-w-56 flex-col items-center gap-2"
			data-testid="store-totem-preview"
		>
			<div className="w-full">
				<KioskFrame theme={kioskTheme(layout)} className="w-full">
					<KioskHome layout={layout} storeName={name} caption={caption} />
				</KioskFrame>
			</div>
		</figure>
	);
}
