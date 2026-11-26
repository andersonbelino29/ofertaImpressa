import { afterAll } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { erpRepositoriesContract } from "../../testing/erp-connection-repository.contract";
import { createErpConnectionRepository } from "./erp-connection.repository";
import { createErpProductRepository } from "./erp-product.repository";

const db = await createTestDb();
afterAll(() => db.close());

// one suite covers both ERP repositories (connection + product cache) on PGlite
erpRepositoriesContract("drizzle", async () => ({
	connections: createErpConnectionRepository(db),
	products: createErpProductRepository(db),
}));
