"use client";

import { useEffect } from "react";

/** Browser prompt when leaving the page with unsaved changes; Ctrl/Cmd+S saves. */
export function useFormGuards({
	dirty,
	onSave,
}: {
	dirty: boolean;
	onSave: () => void;
}) {
	useEffect(() => {
		if (!dirty) return;
		const beforeUnload = (event: BeforeUnloadEvent) => {
			event.preventDefault();
		};
		window.addEventListener("beforeunload", beforeUnload);
		return () => window.removeEventListener("beforeunload", beforeUnload);
	}, [dirty]);

	useEffect(() => {
		const keydown = (event: KeyboardEvent) => {
			if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
				event.preventDefault();
				onSave();
			}
		};
		window.addEventListener("keydown", keydown);
		return () => window.removeEventListener("keydown", keydown);
	}, [onSave]);
}
