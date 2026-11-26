import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { contactRepositoryContract } from "../../testing/contact-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

contactRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
