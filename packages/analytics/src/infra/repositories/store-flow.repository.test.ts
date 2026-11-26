import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { storeFlowRepositoryContract } from "../../testing/store-flow-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

storeFlowRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
