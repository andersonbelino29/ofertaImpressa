import { createInMemoryRepositories, emptyState } from "./in-memory";
import { promotionRepositoryContract } from "./promotion-repository.contract";

promotionRepositoryContract("in-memory", async () =>
	createInMemoryRepositories(emptyState()),
);
