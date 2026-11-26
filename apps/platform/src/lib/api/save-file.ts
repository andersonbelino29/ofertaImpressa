/** Hands a blob to the browser as a download. */
export function saveFile(blob: Blob, filename: string) {
	const href = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = href;
	link.download = filename;
	document.body.append(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(href);
}
