import { cn } from "@offer-hub/ui/lib/utils";

export function LogoMark({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 40 40"
			aria-hidden="true"
			className={cn("size-8 shrink-0", className)}
		>
			<rect width="40" height="40" rx="10" fill="#0bb34b" />
			<rect
				x="1.5"
				y="1.5"
				width="37"
				height="37"
				rx="8.5"
				fill="none"
				stroke="#078738"
				strokeOpacity="0.35"
				strokeWidth="3"
			/>
			<circle
				cx="13.5"
				cy="13.5"
				r="4"
				fill="none"
				stroke="#fff"
				strokeWidth="3"
			/>
			<circle
				cx="26.5"
				cy="26.5"
				r="4"
				fill="none"
				stroke="#fff"
				strokeWidth="3"
			/>
			<path
				d="M28 11 12 29"
				stroke="#fff"
				strokeWidth="3.2"
				strokeLinecap="round"
			/>
		</svg>
	);
}

/** Default Oferta Impressa wordmark when the package runs outside platform shell. */
export function DefaultStationLogo({
	className,
	alt = "Oferta Impressa",
}: {
	className?: string;
	alt?: string;
}) {
	return (
		<span
			role="img"
			aria-label={alt}
			className={cn(
				"inline-flex shrink-0 items-center gap-2 font-extrabold text-xl tracking-tight",
				className,
			)}
		>
			<LogoMark />
			<span aria-hidden="true" className="leading-none">
				<span className="text-[#13231e]">Oferta</span>{" "}
				<span className="text-[#0bb34b]">Impressa</span>
			</span>
		</span>
	);
}
