import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { whatsappConnectionRepositoryContract } from "../../testing/whatsapp-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

whatsappConnectionRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
