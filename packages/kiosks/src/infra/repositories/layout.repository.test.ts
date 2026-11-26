import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { layoutRepositoryContract } from "../../testing/runtime-repositories.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

layoutRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
