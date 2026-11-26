import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { contactListRepositoryContract } from "../../testing/contact-list-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

contactListRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
