import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { repositoriesContract } from "../../testing/repositories.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

repositoriesContract(
	"Postgres (PGlite)",
	async () => createRepositories(db),
	"companies",
);
