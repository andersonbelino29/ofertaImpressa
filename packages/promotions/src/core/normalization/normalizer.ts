/** What the AI receives per item: never the price nor the unit. */
export type NormalizerInput = {
	sku: string;
	description: string;
	/** Label of the current category ("Açougue"…). */
	currentCategory: string;
};

/** What the AI answers per item. */
export type NormalizerOutput = {
	sku: string;
	description: string;
	/** Label (or code) of the category; accepted only when in the list. */
	category: string;
};
