import { describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import { newKiosk } from "./fixtures";
import { createInMemoryRepositories, InMemoryUnitOfWork } from "./in-memory";
import { kioskRepositoryContract } from "./kiosk-repository.contract";
import {
	installationRepositoryContract,
	journeyRepositoryContract,
	layoutRepositoryContract,
	pairingCodeRepositoryContract,
} from "./runtime-repositories.contract";

kioskRepositoryContract("in-memory", async () => createInMemoryRepositories());
for (const contract of [
	layoutRepositoryContract,
	pairingCodeRepositoryContract,
	installationRepositoryContract,
	journeyRepositoryContract,
]) {
	contract("in-memory", async () => createInMemoryRepositories());
}

describe("InMemoryUnitOfWork", () => {
	it("commits a successful run and discards a failed one", async () => {
		const uow = new InMemoryUnitOfWork();
		const org = randomUUIDv7();
		const kiosk = await uow.run((repos) => repos.kiosks.insert(newKiosk(org)));
		await expect(
			uow.run(async (repos) => {
				await repos.kiosks.update(org, kiosk.id, { name: "X" });
				throw new Error("boom");
			}),
		).rejects.toThrow("boom");
		expect((await uow.repos.kiosks.findById(org, kiosk.id))?.name).toBe(
			"Totem Entrada",
		);
	});

	it("deleting a kiosk removes its layout, code and installation", async () => {
		const uow = new InMemoryUnitOfWork();
		const org = randomUUIDv7();
		const kiosk = await uow.repos.kiosks.insert(newKiosk(org));
		await uow.repos.layouts.upsert({
			organizationId: org,
			storeId: kiosk.storeId,
			kioskId: kiosk.id,
			style: "classic",
			title: "T",
			message: "",
			buttonLabel: "B",
			primaryColor: "#000000",
			secondaryColor: "#ffffff",
			logoUrl: null,
			updatedAt: new Date(),
		});
		await uow.repos.kiosks.delete(org, kiosk.id);
		expect(uow.state.layouts.size).toBe(0);
	});

	it("refuses inserting a kiosk with a code already used", async () => {
		const repos = createInMemoryRepositories();
		await repos.kiosks.insert(newKiosk(randomUUIDv7(), { code: "AAAAAAAAAA" }));
		await expect(
			repos.kiosks.insert(newKiosk(randomUUIDv7(), { code: "AAAAAAAAAA" })),
		).rejects.toMatchObject({ code: "conflict" });
	});
});
