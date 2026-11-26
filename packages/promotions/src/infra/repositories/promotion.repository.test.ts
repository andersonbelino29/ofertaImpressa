import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { promotionRepositoryContract } from "../../testing/promotion-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

promotionRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
