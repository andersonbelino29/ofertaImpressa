import { beforeEach, describe, expect, it } from "bun:test";
import { useInMemoryTracing } from "@offer-hub/telemetry/testing/in-memory-tracing";
import { createViaCepAddressLookup } from "./viacep-address-lookup";

const tracing = useInMemoryTracing();
beforeEach(() => tracing.reset());

const PAULISTA = {
	cep: "01310-100",
	logradouro: "Avenida Paulista",
	complemento: "de 612 a 1510 - lado par",
	bairro: "Bela Vista",
	localidade: "São Paulo",
	uf: "SP",
};

const lookup = (
	respond: (url: string, init?: RequestInit) => Promise<Response>,
	timeoutMs = 50,
) => {
	const urls: string[] = [];
	const adapter = createViaCepAddressLookup({
		timeoutMs,
		fetch: (url, init) => {
			urls.push(url);
			return respond(url, init);
		},
	});
	return { adapter, urls };
};

const resultAttr = () =>
	tracing.spans().find((s) => s.name === "viacep.lookup")?.attributes.result;

describe("ViaCEP address lookup", () => {
	it("maps the ViaCEP body to an address", async () => {
		const { adapter, urls } = lookup(async () => Response.json(PAULISTA));
		expect(await adapter.byZipCode("01310100")).toEqual({
			zipCode: "01310100",
			street: "Avenida Paulista",
			complement: "de 612 a 1510 - lado par",
			neighborhood: "Bela Vista",
			city: "São Paulo",
			state: "SP",
		});
		expect(urls).toEqual(["https://viacep.com.br/ws/01310100/json/"]);
		expect(resultAttr()).toBe("ok");
	});

	it("uses null for an empty complement", async () => {
		const { adapter } = lookup(async () =>
			Response.json({ ...PAULISTA, complemento: "" }),
		);
		expect((await adapter.byZipCode("01310100"))?.complement).toBeNull();
	});

	it("is null for an unknown CEP", async () => {
		const { adapter } = lookup(async () => Response.json({ erro: "true" }));
		expect(await adapter.byZipCode("99999999")).toBeNull();
		expect(resultAttr()).toBe("not_found");
	});

	it("is null for an unexpected body (unknown UF)", async () => {
		const { adapter } = lookup(async () =>
			Response.json({ ...PAULISTA, uf: "XX" }),
		);
		expect(await adapter.byZipCode("01310100")).toBeNull();
	});

	it("is null after the timeout", async () => {
		const { adapter } = lookup(
			(_url, init) =>
				new Promise((_, reject) => {
					init?.signal?.addEventListener("abort", () =>
						reject(init.signal?.reason),
					);
				}),
			10,
		);
		expect(await adapter.byZipCode("01310100")).toBeNull();
		expect(resultAttr()).toBe("timeout");
	});

	it("is null when ViaCEP fails", async () => {
		const { adapter } = lookup(async () => new Response("", { status: 502 }));
		expect(await adapter.byZipCode("01310100")).toBeNull();
		expect(resultAttr()).toBe("error");
	});
});
