import { afterAll, describe, expect, it } from "bun:test";
import type { CrmEvents } from "@offer-hub/crm";
import { createCrmInfra } from "@offer-hub/crm/infra";
import { createCrmModule } from "@offer-hub/crm/module";
import { FakeStoreLookup } from "@offer-hub/crm/testing";
import { createApi } from "@offer-hub/http";
import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import { createApiDocs } from "@offer-hub/openapi";
import { createAreaFixture } from "../../testing/area-fixture";
import { crmModule, crmTags } from "./crm.module";

type Body<T> = { data: T };

const stores = new FakeStoreLookup();
const events = new RecordingEventPublisher<CrmEvents>();
let crm: ReturnType<typeof createCrmModule> | undefined;
const f = await createAreaFixture(({ auth, db }) => {
	crm = createCrmModule({ ...createCrmInfra({ db }), events, stores });
	return crmModule({ auth, crm });
}, "fluxo");
afterAll(() => f.close());

describe("crmModule (critical flow)", () => {
	it("exposes both tags", () => {
		expect(crmTags.map((t) => t.name)).toEqual(["Contacts", "Contact lists"]);
	});

	it("a kiosk registration, an import and a list end in the audience of a campaign", async () => {
		const { bearer, organizationId } = await f.signUpWithOrg(
			"dono@fluxo.com",
			"fluxo-2",
		);
		const storeId = crypto.randomUUID();
		stores.add(organizationId, {
			id: storeId,
			name: "Mercado Fluxo",
			status: "active",
		});
		const directory = crm?.directory;
		if (!directory) throw new Error("module not mounted");

		const kiosk = await directory.registerFromKiosk(organizationId, {
			storeId,
			name: "Cliente Totem",
			whatsapp: "48999170001",
			consent: true,
			source: "kiosk",
		});
		expect(kiosk.created).toBe(true);

		const form = new FormData();
		form.set(
			"file",
			new File(
				[
					"NOME,WHATSAPP,TAGS\nCliente Totem,48999170001,vip\nCliente Planilha,48999170002,padaria\n",
				],
				"c.csv",
			),
		);
		form.set("storeId", storeId);
		const imported = await f.call("/v1/contacts/imports", {
			method: "POST",
			headers: bearer,
			body: form,
		});
		expect(((await imported.json()) as Body<unknown>).data).toEqual({
			imported: 1,
			updated: 1,
			skipped: [],
		});

		const listed = await f.call("/v1/contacts?sort=name:asc", {
			headers: bearer,
		});
		const contacts = (
			(await listed.json()) as Body<
				{ id: string; name: string; source: string }[]
			>
		).data;
		expect(contacts.map((c) => [c.name, c.source])).toEqual([
			["Cliente Planilha", "import"],
			["Cliente Totem", "kiosk"],
		]);

		const bulk = await f.send("POST", "/v1/contacts/bulk", bearer, {
			action: "add_to_list",
			contactIds: contacts.map((c) => c.id),
			newListName: "Campanha de sexta",
		});
		const { listId } = ((await bulk.json()) as Body<{ listId: string }>).data;

		const audience = await directory.audience(organizationId, { listId });
		expect(audience.map((m) => m.name)).toEqual([
			"Cliente Planilha",
			"Cliente Totem",
		]);
		expect(await directory.countByStore(organizationId, storeId)).toBe(2);
		expect(events.types()).toEqual([
			"contact.registered",
			"contact.imported",
			"contact_list.created",
			"contact_list.members_added",
		]);
	});
});

type Spec = {
	paths: Record<
		string,
		Record<
			string,
			{ tags: string[]; requestBody?: { content: Record<string, unknown> } }
		>
	>;
};

describe("crmModule docs", () => {
	it("documents every route with its tag, the import as multipart", async () => {
		const app = createApi({
			name: "platform-api",
			version: "0.0.0-test",
			environment: "test",
			cors: { origin: "http://localhost:3001" },
			docs: await createApiDocs({
				title: "test",
				version: "0.0.0-test",
				environment: "test",
				publicUrl: "http://localhost:3000",
				description: "test",
				tags: crmTags,
			}),
		}).use(
			crmModule({
				auth: f.auth,
				crm: crm as ReturnType<typeof createCrmModule>,
			}),
		);
		const res = await app.handle(
			new Request("http://localhost:3000/docs/json"),
		);
		const spec = (await res.json()) as Spec;
		expect(spec.paths["/v1/contacts/imports"]?.post?.tags).toEqual([
			"Contacts",
		]);
		expect(
			Object.keys(
				spec.paths["/v1/contacts/imports"]?.post?.requestBody?.content ?? {},
			),
		).toContain("multipart/form-data");
		expect(
			spec.paths["/v1/contact-lists/{id}/members/{contactId}"]?.delete?.tags,
		).toEqual(["Contact lists"]);
	});
});
