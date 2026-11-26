import type { Uf } from "@offer-hub/kernel";

export type Address = {
	zipCode: string | null;
	street: string | null;
	number: string | null;
	complement: string | null;
	neighborhood: string | null;
	city: string | null;
	state: Uf | null;
};
