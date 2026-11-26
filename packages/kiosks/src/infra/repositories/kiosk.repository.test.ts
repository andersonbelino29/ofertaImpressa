import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { kioskRepositoryContract } from "../../testing/kiosk-repository.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

kioskRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
