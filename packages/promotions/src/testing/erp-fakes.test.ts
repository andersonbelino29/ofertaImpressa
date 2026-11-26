import { erpRepositoriesContract } from "./erp-connection-repository.contract";
import {
	InMemoryErpConnectionRepository,
	InMemoryErpProductRepository,
} from "./erp-fakes";

erpRepositoriesContract("in-memory", async () => ({
	connections: new InMemoryErpConnectionRepository(),
	products: new InMemoryErpProductRepository(),
}));
