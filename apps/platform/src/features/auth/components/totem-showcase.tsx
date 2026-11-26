import { cn } from "@offer-hub/ui/lib/utils";
import { BarChart3, Printer, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";

const RECEIPT_ITEMS = ["item1", "item2", "item3", "item4", "item5"] as const;
const BENEFITS = [
	{ key: "print", icon: Printer },
	{ key: "consent", icon: ShieldCheck },
	{ key: "results", icon: BarChart3 },
] as const;

/** Zig-zag bottom edge of the printed receipt. */
const TEAR = (() => {
	const teeth = 14;
	const points = ["0 0", "100% 0"];
	for (let i = teeth; i >= 0; i -= 1) {
		const x = (i / teeth) * 100;
		const y = i % 2 === 0 ? "100%" : "calc(100% - 8px)";
		points.push(`${x}% ${y}`);
	}
	return `polygon(${points.join(", ")})`;
})();

/**
 * Side panel of the auth screens: a Totem printing the offers of the day,
 * which is what OfertaHub does in the store.
 */
export function TotemShowcase({ className }: { className?: string }) {
	const t = useTranslations("AuthShell.showcase");

	return (
		<aside
			className={cn(
				"relative isolate flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground xl:p-14",
				className,
			)}
		>
			<style>{`
				@keyframes oh-receipt-print {
					from { transform: translateY(-38%); opacity: 0; }
					to { transform: translateY(0); opacity: 1; }
				}
				@keyframes oh-float {
					0%, 100% { transform: translateY(0); }
					50% { transform: translateY(-6px); }
				}
			`}</style>
			<div
				aria-hidden
				className="pointer-events-none absolute -top-32 -right-32 -z-10 size-[28rem] rounded-full bg-primary-foreground/10 blur-2xl"
			/>
			<div
				aria-hidden
				className="pointer-events-none absolute -bottom-40 -left-24 -z-10 size-[26rem] rounded-full bg-primary-foreground/10"
			/>
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_1px_1px,color-mix(in_oklab,var(--primary-foreground)_18%,transparent)_1px,transparent_0)] bg-size-[22px_22px] opacity-60"
			/>

			<div className="max-w-md space-y-4">
				<span className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1 font-bold text-[11px] uppercase tracking-[0.16em]">
					<span className="size-1.5 rounded-full bg-primary-foreground" />
					{t("eyebrow")}
				</span>
				<h2 className="text-balance font-heading font-semibold text-3xl leading-tight tracking-tight xl:text-4xl">
					{t("title")}
				</h2>
				<p className="text-primary-foreground/80 leading-relaxed">
					{t("description")}
				</p>
			</div>

			<div className="relative mx-auto my-8 flex w-full max-w-sm items-start justify-center gap-5">
				{/* the Totem */}
				<div
					aria-hidden
					className="relative w-44 shrink-0 rounded-[1.75rem] bg-primary-foreground/15 p-2.5 shadow-2xl ring-1 ring-primary-foreground/25 motion-safe:[animation:oh-float_6s_ease-in-out_infinite]"
				>
					<div className="flex aspect-9/16 flex-col items-center justify-between rounded-[1.25rem] bg-card px-3 py-5 text-center text-card-foreground">
						<div className="space-y-1.5">
							<span className="mx-auto block size-7 rounded-lg bg-primary/15" />
							<p className="font-black text-[13px] text-primary leading-tight tracking-tight">
								{t("kioskTitle")}
							</p>
							<p className="text-[9px] text-muted-foreground leading-snug">
								{t("kioskMessage")}
							</p>
						</div>
						<div className="w-full space-y-1.5">
							{[0, 1, 2].map((row) => (
								<span
									key={row}
									className="block h-1.5 rounded-full bg-muted"
									style={{ width: `${90 - row * 18}%` }}
								/>
							))}
						</div>
						<span className="w-full rounded-lg bg-primary px-2 py-2 font-black text-[9px] text-primary-foreground tracking-wide">
							{t("kioskButton")}
						</span>
					</div>
					<span className="mx-auto mt-2 block h-1.5 w-16 rounded-full bg-primary-foreground/30" />
				</div>

				{/* the printed list of offers */}
				<figure
					className="relative mt-16 w-52 overflow-hidden"
					aria-label={t("receiptLabel")}
				>
					<div
						className="bg-card px-4 pt-4 pb-6 font-mono text-[10px] text-card-foreground shadow-xl motion-safe:[animation:oh-receipt-print_1.4s_cubic-bezier(.2,.8,.2,1)_both]"
						style={{ clipPath: TEAR }}
					>
						<p className="text-center font-bold text-[11px] tracking-wider">
							{t("receiptTitle")}
						</p>
						<p className="mb-2 text-center text-muted-foreground">
							{t("receiptDate")}
						</p>
						<div className="border-foreground/20 border-t border-dashed" />
						<ul className="space-y-1.5 py-2">
							{RECEIPT_ITEMS.map((key) => (
								<li key={key} className="flex items-baseline gap-2">
									<span className="min-w-0 flex-1 truncate">
										{t(`receipt.${key}.name`)}
									</span>
									<span className="shrink-0 font-bold text-primary">
										{t(`receipt.${key}.price`)}
									</span>
								</li>
							))}
						</ul>
						<div className="border-foreground/20 border-t border-dashed" />
						<p className="pt-2 text-center text-muted-foreground leading-snug">
							{t("receiptFooter")}
						</p>
					</div>
				</figure>
			</div>

			<ul className="grid gap-3 xl:grid-cols-3">
				{BENEFITS.map(({ key, icon: Icon }) => (
					<li
						key={key}
						className="flex items-center gap-3 rounded-xl bg-primary-foreground/10 px-3 py-2.5 ring-1 ring-primary-foreground/15 xl:flex-col xl:items-start xl:gap-2"
					>
						<Icon className="size-4 shrink-0" />
						<span className="font-medium text-sm leading-snug">
							{t(`benefits.${key}`)}
						</span>
					</li>
				))}
			</ul>
		</aside>
	);
}
