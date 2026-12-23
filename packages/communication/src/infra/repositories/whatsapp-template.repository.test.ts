import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { whatsappTemplateRepositoryContract } from "../../testing/whatsapp-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

whatsappTemplateRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
