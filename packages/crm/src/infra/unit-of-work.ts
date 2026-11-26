import type { Database } from "@offer-hub/db";
import { span } from "@offer-hub/telemetry";
import type { CrmRepositories, UnitOfWork } from "../core/ports";
import { createContactRepository } from "./repositories/contact.repository";
import { createContactListRepository } from "./repositories/contact-list.repository";

export function createRepositories(db: Database): CrmRepositories {
	return {
		contacts: createContactRepository(db),
		lists: createContactListRepository(db),
	};
}

export const UOW_SPAN = "crm.uow";

export function createUnitOfWork(db: Database): UnitOfWork {
	return {
		repos: createRepositories(db),
		run(work) {
			return span(UOW_SPAN, () =>
				db.transaction((tx) => work(createRepositories(tx as Database))),
			);
		},
	};
}
