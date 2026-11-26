/** Lower case without accents: the key for accent/case-insensitive matches. */
export function foldText(value: string): string {
	return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}
