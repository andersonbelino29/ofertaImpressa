import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import {
	installationRepositoryContract,
	pairingCodeRepositoryContract,
} from "../../testing/runtime-repositories.contract";
import { createRepositories } from "../unit-of-work";

const db = await createTestDb();
afterAll(() => db.close());

pairingCodeRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
installationRepositoryContract("Postgres (PGlite)", async () =>
	createRepositories(db),
);
