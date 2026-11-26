import { notFound } from "next/navigation";
import { isDev } from "@/config/env";

export function devOnly() {
	if (!isDev) notFound();
}
