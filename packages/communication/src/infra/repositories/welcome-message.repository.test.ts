import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { welcomeRepositoryContract } from "../../testing/welcome-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

welcomeRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
