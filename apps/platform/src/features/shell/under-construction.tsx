"use client";

import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { ConstructionIcon } from "lucide-react";
import { useEffect } from "react";
import { findNavTrail } from "@/config/navigation";
import { usePathname } from "@/i18n/navigation";

export function UnderConstruction() {
	const pathname = usePathname();
	const trail = findNavTrail(pathname);
	const title = trail.at(-1)?.title ?? "Em construção";
	useEffect(() => {
		document.title = `OfertaHub - ${title}`;
	}, [title]);
	return (
		<div className="flex min-w-0 flex-col gap-6">
			<EmptyState
				className="h-(--content-full-height)"
				icon={<ConstructionIcon />}
				title={title}
				description="Em construção."
			/>
		</div>
	);
}
