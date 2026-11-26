import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { subscriptionRepositoryContract } from "../../testing/subscription-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

subscriptionRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
