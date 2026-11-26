"use client";

import { ArrowRight, type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";

const CARD =
	"group flex min-w-0 flex-col gap-3 rounded-xl bg-card p-5 text-left shadow-sm ring-1 ring-foreground/10 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Body({
	icon: Icon,
	title,
	description,
	cta,
}: {
	icon: LucideIcon;
	title: string;
	description: string;
	cta: string;
}) {
	return (
		<>
			<span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
				<Icon className="size-4" />
			</span>
			<span className="space-y-1">
				<span className="block font-heading font-semibold">{title}</span>
				<span className="block text-muted-foreground text-sm leading-relaxed">
					{description}
				</span>
			</span>
			<span className="mt-auto inline-flex items-center gap-1 font-medium text-primary text-sm">
				{cta}
				<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
			</span>
		</>
	);
}

/** A card that opens another screen or another tab. */
export function ShortcutCard(
	props: {
		icon: LucideIcon;
		title: string;
		description: string;
		cta: string;
	} & (
		| { href: string; onClick?: never }
		| { onClick: () => void; href?: never }
	),
) {
	const { href, onClick, ...body } = props;
	if (href) {
		return (
			<Link href={href as never} className={CARD}>
				<Body {...body} />
			</Link>
		);
	}
	return (
		<button type="button" onClick={onClick} className={CARD}>
			<Body {...body} />
		</button>
	);
}
