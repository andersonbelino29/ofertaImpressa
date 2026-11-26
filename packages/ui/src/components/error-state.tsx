import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@offer-hub/ui/components/empty";
import { cn } from "@offer-hub/ui/lib/utils";

const codes = ["403", "404", "500"] as const;

type ErrorCode = (typeof codes)[number];

type ErrorStateProps = {
	code: ErrorCode;
	title: React.ReactNode;
	description?: React.ReactNode;
	actions?: React.ReactNode;
	className?: string;
};

function ErrorState({
	code,
	title,
	description,
	actions,
	className,
}: ErrorStateProps) {
	return (
		<Empty className={cn("h-full min-h-64 border-none", className)}>
			<EmptyHeader>
				<p
					className={cn(
						"font-heading text-5xl tracking-tight",
						code === "500" ? "text-destructive" : "text-primary",
					)}
				>
					{code}
				</p>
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

export type { ErrorCode };
export { codes as errorCodes, ErrorState };
