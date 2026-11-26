import { cn } from "@offer-hub/ui/lib/utils";
import Image from "next/image";
import { initialsOf } from "../model/br-format";

/** Logo of the store, or its initials over its brand color. */
export function EntityAvatar({
	name,
	logoUrl,
	color,
	className,
}: {
	name: string;
	logoUrl?: string | null;
	/** Brand color (from data); the theme primary when missing. */
	color?: string | null;
	className?: string;
}) {
	if (logoUrl) {
		return (
			<span
				className={cn(
					"relative block size-10 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-foreground/10",
					className,
				)}
			>
				<Image
					src={logoUrl}
					alt=""
					fill
					unoptimized
					className="object-contain p-1"
				/>
			</span>
		);
	}
	return (
		<span
			aria-hidden
			style={color ? { backgroundColor: color } : undefined}
			className={cn(
				"flex size-10 shrink-0 items-center justify-center rounded-lg font-semibold text-sm text-white",
				!color && "bg-primary text-primary-foreground",
				className,
			)}
		>
			{initialsOf(name)}
		</span>
	);
}
