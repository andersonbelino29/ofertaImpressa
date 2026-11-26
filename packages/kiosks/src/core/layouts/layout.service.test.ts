import { describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import { randomUUIDv7 } from "bun";
import { createKiosksTestbed } from "../../testing";
import { DEFAULT_LAYOUT } from "./layout";

const layoutInput = (
	storeId: string,
	overrides: Record<string, unknown> = {},
) => ({
	storeId,
	style: "contrast",
	title: "SUPER OFERTAS",
	message: "Toque para imprimir.",
	buttonLabel: "QUERO",
	primaryColor: "#222222",
	secondaryColor: "#ffd400",
	...overrides,
});

describe("LayoutService.get", () => {
	it("falls back to the store branding and the defaults", async () => {
		const t = createKiosksTestbed();
		const store = t.stores.add(t.organizationId, {
			primaryColor: "#aa0000",
			logoUrl: "https://cdn/logo.png",
		});
		const view = await t.module.layouts.get(t.organizationId, {
			storeId: store.id,
		});
		expect(view).toEqual({
			storeId: store.id,
			kioskId: null,
			layout: {
				...DEFAULT_LAYOUT,
				primaryColor: "#aa0000",
				secondaryColor: "#0bb34b",
				logoUrl: "https://cdn/logo.png",
				source: "default",
			},
			updatedAt: null,
		});
	});

	it("resolves kiosk → store default with the source", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		await t.module.layouts.save(t.organizationId, layoutInput(t.store.id));
		const store = await t.module.layouts.get(t.organizationId, {
			storeId: t.store.id,
			kioskId: kiosk.id,
		});
		expect(store.layout).toMatchObject({
			title: "SUPER OFERTAS",
			source: "store",
		});
		expect(store.updatedAt).toEqual(t.clock.now());

		await t.module.layouts.save(
			t.organizationId,
			layoutInput(t.store.id, { kioskId: kiosk.id, title: "TOTEM 1" }),
		);
		const own = await t.module.layouts.get(t.organizationId, {
			storeId: t.store.id,
			kioskId: kiosk.id,
		});
		expect(own.layout).toMatchObject({ title: "TOTEM 1", source: "kiosk" });
		const fallback = await t.module.layouts.get(t.organizationId, {
			storeId: t.store.id,
		});
		expect(fallback.layout.title).toBe("SUPER OFERTAS");
	});

	it("404 for an unknown store or kiosk", async () => {
		const t = createKiosksTestbed();
		await expect(
			t.module.layouts.get(t.organizationId, { storeId: randomUUIDv7() }),
		).rejects.toMatchObject({ code: "not_found" });
		await expect(
			t.module.layouts.get(t.organizationId, {
				storeId: t.store.id,
				kioskId: randomUUIDv7(),
			}),
		).rejects.toMatchObject({
			code: "not_found",
			message: "Totem não encontrado.",
		});
	});

	it("refuses a kiosk of another store", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		const other = t.stores.add(t.organizationId);
		const error = await t.module.layouts
			.get(t.organizationId, { storeId: other.id, kioskId: kiosk.id })
			.catch((e: DomainError) => e);
		expect(error).toBeInstanceOf(DomainError);
		expect((error as DomainError).errors?.[0]).toMatchObject({
			path: "kioskId",
			message: "Totem não pertence à loja.",
		});
	});
});

describe("LayoutService.save", () => {
	it("upserts one row per store and kiosk", async () => {
		const t = createKiosksTestbed();
		const first = await t.module.layouts.save(
			t.organizationId,
			layoutInput(t.store.id),
		);
		t.clock.advance();
		const second = await t.module.layouts.save(
			t.organizationId,
			layoutInput(t.store.id, { title: "NOVO", logoUrl: "https://cdn/x.png" }),
		);
		expect(second.id).toBe(first.id);
		expect(second).toMatchObject({
			title: "NOVO",
			kioskId: null,
			secondaryColor: "#ffd400",
			logoUrl: "https://cdn/x.png",
		});
	});

	it("explains a missing title or button", async () => {
		const t = createKiosksTestbed();
		await expect(
			t.module.layouts.save(
				t.organizationId,
				layoutInput(t.store.id, { title: "" }),
			),
		).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "title", message: "Preencha o título e o botão." }],
		});
	});

	it("refuses an unknown store", async () => {
		const t = createKiosksTestbed();
		await expect(
			t.module.layouts.save(t.organizationId, layoutInput(randomUUIDv7())),
		).rejects.toMatchObject({ code: "not_found" });
	});

	it("refuses a kiosk of another store", async () => {
		const t = createKiosksTestbed();
		const kiosk = await t.activeKiosk();
		const other = t.stores.add(t.organizationId);
		await expect(
			t.module.layouts.save(
				t.organizationId,
				layoutInput(other.id, { kioskId: kiosk.id }),
			),
		).rejects.toMatchObject({ code: "invalid_input" });
	});
});
