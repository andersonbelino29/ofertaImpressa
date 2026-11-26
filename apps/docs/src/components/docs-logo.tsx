/** OfertaHub wordmark: green % badge + "Oferta" (text color) + "Hub" (green). */
export function DocsLogo() {
	return (
		<span className="inline-flex items-center gap-2 font-extrabold text-lg tracking-tight">
			<svg viewBox="0 0 40 40" aria-hidden="true" className="size-7 shrink-0">
				<rect width="40" height="40" rx="10" fill="#0bb34b" />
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
			<span className="leading-none">
				<span className="text-fd-foreground">Oferta</span>
				<span className="text-[#0bb34b]">Hub</span>
			</span>
		</span>
	);
}
