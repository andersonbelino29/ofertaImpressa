import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { campaignRepositoryContract } from "../../testing/campaign-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

campaignRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
