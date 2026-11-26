import { cn } from "@offer-hub/ui/lib/utils";

/**
 * Kiosk illustration (as the MVP's KioskArt): green when the Totem is
 * enabled, grey otherwise. Uses the theme's primary color.
 */
export function KioskArt({
	active,
	className,
}: {
	active: boolean;
	className?: string;
}) {
	const accent = active ? "var(--primary)" : "var(--muted-foreground)";
	return (
		<svg
			viewBox="0 0 90 150"
			aria-hidden="true"
			data-active={active}
			className={cn("h-32 w-auto shrink-0", !active && "opacity-70", className)}
		>
			<ellipse
				cx="45"
				cy="144"
				rx="35"
				ry="4.5"
				fill="currentColor"
				opacity=".08"
			/>
			<path d="M27 84h36l8 55H19z" fill={accent} />
			<path d="M27 84h10l-7 55H19z" fill="#000" opacity=".12" />
			<rect
				x="15"
				y="4"
				width="60"
				height="86"
				rx="8"
				fill={active ? "#243944" : "#929da5"}
			/>
			<rect
				x="20"
				y="10"
				width="50"
				height="66"
				rx="4"
				fill={active ? "#ecfff5" : "#e6eaed"}
			/>
			<rect x="26" y="18" width="38" height="15" rx="3" fill={accent} />
			<text
				x="45"
				y="29"
				textAnchor="middle"
				fill="#fff"
				fontSize="10"
				fontWeight="bold"
			>
				%
			</text>
			<path d="M27 42h36M27 48h27M27 54h33" stroke={accent} strokeWidth="3" />
			<rect x="28" y="62" width="34" height="7" rx="3" fill={accent} />
			<circle cx="45" cy="83" r="2" fill="#fff" />
			<rect x="33" y="101" width="24" height="5" rx="2" fill="#28434b" />
			<path d="M35 106h20v17l-5-2-5 2-5-2-5 2z" fill="#fff" />
			<path d="M39 111h12m-12 4h9" stroke="#adc8be" strokeWidth="1.5" />
			<rect x="15" y="137" width="60" height="5" rx="2" fill={accent} />
		</svg>
	);
}
