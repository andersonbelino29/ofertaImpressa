import { ContactService } from "./core/contacts/contact.service";
import { ContactImportService } from "./core/imports/contact-import.service";
import { ContactListService } from "./core/lists/contact-list.service";
import type {
	Clock,
	ContactSheetReader,
	EventPublisher,
	StoreLookup,
	UnitOfWork,
} from "./core/ports";
import { createContactDirectory } from "./core/public-api";

export type CrmDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	/** store-network `StoreDirectory` (only `findStore` is used). */
	stores: StoreLookup;
	sheets: ContactSheetReader;
};

export function createCrmModule(deps: CrmDeps) {
	return {
		contacts: new ContactService(deps),
		lists: new ContactListService(deps),
		imports: new ContactImportService(deps),
		directory: createContactDirectory(deps),
	};
}

export type CrmModule = ReturnType<typeof createCrmModule>;
