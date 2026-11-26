import { describe, expect, it } from "bun:test";
import { contactListRepositoryContract } from "./contact-list-repository.contract";
import { contactRepositoryContract } from "./contact-repository.contract";
import {
	createInMemoryRepositories,
	emptyState,
	FakeSheetReader,
	InMemoryUnitOfWork,
} from "./in-memory";

const setup = async () => createInMemoryRepositories(emptyState());

contactRepositoryContract("in-memory", setup);
contactListRepositoryContract("in-memory", setup);

describe("InMemoryUnitOfWork", () => {
	it("rolls back and injects one failure", async () => {
		const uow = new InMemoryUnitOfWork();
		uow.failNext("lists.insert");
		await expect(
			uow.run((repos) =>
				repos.lists.insert({
					organizationId: "o",
					name: "x",
					description: null,
					archivedAt: null,
					createdAt: new Date(),
					updatedAt: new Date(),
				}),
			),
		).rejects.toThrow("Injected failure in lists.insert");
		expect(uow.state.lists.size).toBe(0);
	});
});

describe("FakeSheetReader", () => {
	it("returns the prepared sheet and records the file", async () => {
		const reader = new FakeSheetReader();
		reader.next(["NOME", "WHATSAPP"], [["Ana", 48999120001], ["Bia"]]);
		const sheet = await reader.read({ name: "a.csv", bytes: new Uint8Array() });
		expect(sheet.rows).toEqual([
			{ NOME: "Ana", WHATSAPP: 48999120001 },
			{ NOME: "Bia", WHATSAPP: "" },
		]);
		expect(reader.files).toHaveLength(1);
	});
});
