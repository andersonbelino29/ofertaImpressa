import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@offer-hub/ui/components/empty";
import { cn } from "@offer-hub/ui/lib/utils";

type EmptyStateProps = {
	icon?: React.ReactNode;
	title: React.ReactNode;
	description?: React.ReactNode;
	actions?: React.ReactNode;
	className?: string;
};

function EmptyState({
	icon,
	title,
	description,
	actions,
	className,
}: EmptyStateProps) {
	return (
		<Empty className={cn("h-full min-h-64", className)}>
			<EmptyHeader>
				{icon ? <EmptyMedia variant="icon">{icon}</EmptyMedia> : null}
				<EmptyTitle className="font-heading text-xl">{title}</EmptyTitle>
				{description ? (
					<EmptyDescription>{description}</EmptyDescription>
				) : null}
			</EmptyHeader>
			{actions ? (
				<EmptyContent className="flex-row justify-center gap-2">
					{actions}
				</EmptyContent>
			) : null}
		</Empty>
	);
}

export { EmptyState };
