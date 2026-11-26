import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { KiosksRepositories } from "../core/ports";
import { BASE_TIME, newJourney, newKiosk, newLayout } from "./fixtures";

const at = (seconds: number) => new Date(BASE_TIME + seconds * 1000);

type Setup = () => Promise<KiosksRepositories>;

function useRepos(setup: Setup) {
	const ref = {} as { repos: KiosksRepositories };
	beforeAll(async () => {
		ref.repos = await setup();
	});
	return ref;
}

const kioskOf = (repos: KiosksRepositories, org: string) =>
	repos.kiosks.insert(newKiosk(org, { storeId: randomUUIDv7() }));

export function layoutRepositoryContract(name: string, setup: Setup) {
	const ref = useRepos(setup);
	describe(`LayoutRepository contract (${name})`, () => {
		it("keeps one store default and one row per kiosk", async () => {
			const org = randomUUIDv7();
			const kiosk = await kioskOf(ref.repos, org);
			const storeId = kiosk.storeId;
			expect(await ref.repos.layouts.find(org, storeId, null)).toBeNull();
			const first = await ref.repos.layouts.upsert(newLayout(org, storeId));
			const updated = await ref.repos.layouts.upsert(
				newLayout(org, storeId, {
					title: "NOVO",
					logoUrl: "https://cdn/l.png",
					updatedAt: at(5),
				}),
			);
			expect(updated.id).toBe(first.id);
			expect(updated).toMatchObject({
				title: "NOVO",
				logoUrl: "https://cdn/l.png",
				updatedAt: at(5),
			});
			const own = await ref.repos.layouts.upsert(
				newLayout(org, storeId, { kioskId: kiosk.id, style: "contrast" }),
			);
			expect(own.id).not.toBe(first.id);
			expect(await ref.repos.layouts.find(org, storeId, kiosk.id)).toEqual(own);
			expect(await ref.repos.layouts.find(org, storeId, null)).toEqual(updated);
			expect(
				await ref.repos.layouts.find(randomUUIDv7(), storeId, null),
			).toBeNull();
		});
	});
}

export function pairingCodeRepositoryContract(name: string, setup: Setup) {
	const ref = useRepos(setup);
	describe(`PairingCodeRepository contract (${name})`, () => {
		it("upserts one code per kiosk, finds by hash, marks used and deletes", async () => {
			const org = randomUUIDv7();
			const kiosk = await kioskOf(ref.repos, org);
			const hash = (s: string) => `${s}-${kiosk.id}`;
			await ref.repos.pairingCodes.upsert({
				kioskId: kiosk.id,
				organizationId: org,
				codeHash: hash("a"),
				expiresAt: at(600),
				usedAt: null,
				createdAt: at(0),
			});
			await ref.repos.pairingCodes.markUsed(org, kiosk.id, at(10));
			expect(await ref.repos.pairingCodes.findByHash(hash("a"))).toMatchObject({
				kioskId: kiosk.id,
				organizationId: org,
				usedAt: at(10),
				expiresAt: at(600),
			});
			const replaced = await ref.repos.pairingCodes.upsert({
				kioskId: kiosk.id,
				organizationId: org,
				codeHash: hash("b"),
				expiresAt: at(1200),
				usedAt: null,
				createdAt: at(600),
			});
			expect(replaced).toMatchObject({ codeHash: hash("b"), usedAt: null });
			expect(await ref.repos.pairingCodes.findByHash(hash("a"))).toBeNull();
			await ref.repos.pairingCodes.markUsed(randomUUIDv7(), kiosk.id, at(20));
			expect(
				(await ref.repos.pairingCodes.findByHash(hash("b")))?.usedAt,
			).toBeNull();
			await ref.repos.pairingCodes.delete(randomUUIDv7(), kiosk.id);
			expect(await ref.repos.pairingCodes.findByHash(hash("b"))).not.toBeNull();
			await ref.repos.pairingCodes.delete(org, kiosk.id);
			expect(await ref.repos.pairingCodes.findByHash(hash("b"))).toBeNull();
		});
	});
}

export function installationRepositoryContract(name: string, setup: Setup) {
	const ref = useRepos(setup);
	describe(`InstallationRepository contract (${name})`, () => {
		it("one installation per kiosk and per device; touch; delete", async () => {
			const org = randomUUIDv7();
			const kiosk = await kioskOf(ref.repos, org);
			const other = await kioskOf(ref.repos, org);
			const installationId = randomUUIDv7();
			const installation = {
				kioskId: kiosk.id,
				organizationId: org,
				installationId,
				secretHash: "h".repeat(64),
				appVersion: null,
				activatedAt: at(0),
				lastSeenAt: null,
			};
			expect(await ref.repos.installations.insert(installation)).toEqual(
				installation,
			);
			expect(await ref.repos.installations.findByKiosk(org, kiosk.id)).toEqual(
				installation,
			);
			expect(
				await ref.repos.installations.findByKiosk(randomUUIDv7(), kiosk.id),
			).toBeNull();
			expect(
				await ref.repos.installations.findByInstallationId(installationId),
			).toEqual(installation);
			await expect(
				ref.repos.installations.insert({ ...installation, kioskId: other.id }),
			).rejects.toMatchObject({ code: "conflict" });
			await expect(
				ref.repos.installations.insert({
					...installation,
					installationId: randomUUIDv7(),
				}),
			).rejects.toMatchObject({ code: "conflict" });

			await ref.repos.installations.touch(org, kiosk.id, at(30), "2.2.0");
			await ref.repos.installations.touch(
				randomUUIDv7(),
				kiosk.id,
				at(60),
				"x",
			);
			expect(
				await ref.repos.installations.findByKiosk(org, kiosk.id),
			).toMatchObject({
				lastSeenAt: at(30),
				appVersion: "2.2.0",
			});
			await ref.repos.installations.delete(randomUUIDv7(), kiosk.id);
			expect(
				await ref.repos.installations.findByKiosk(org, kiosk.id),
			).not.toBeNull();
			await ref.repos.installations.delete(org, kiosk.id);
			expect(
				await ref.repos.installations.findByInstallationId(installationId),
			).toBeNull();
		});
	});
}

export function journeyRepositoryContract(name: string, setup: Setup) {
	const ref = useRepos(setup);
	describe(`JourneyRepository contract (${name})`, () => {
		it("inserts once, updates within the organization", async () => {
			const org = randomUUIDv7();
			const journey = newJourney(org);
			expect(await ref.repos.journeys.insert(journey)).toEqual(journey);
			await expect(ref.repos.journeys.insert(journey)).rejects.toMatchObject({
				code: "conflict",
			});
			const updated = await ref.repos.journeys.update(org, journey.id, {
				choice: "yes",
				answeredAt: at(5),
				contactId: randomUUIDv7(),
				newContact: true,
				printStatus: "submitted",
				printStatusAt: at(6),
			});
			expect(updated).toMatchObject({
				choice: "yes",
				newContact: true,
				printStatus: "submitted",
			});
			expect(await ref.repos.journeys.findById(org, journey.id)).toEqual(
				updated,
			);
			expect(
				await ref.repos.journeys.findById(randomUUIDv7(), journey.id),
			).toBeNull();
			await expect(
				ref.repos.journeys.update(randomUUIDv7(), journey.id, { choice: "no" }),
			).rejects.toMatchObject({ code: "not_found" });
		});

		it("returns facts in the period (inclusive) by store and origin, oldest first", async () => {
			const org = randomUUIDv7();
			const storeA = randomUUIDv7();
			const storeB = randomUUIDv7();
			const rows = [
				newJourney(org, { storeId: storeA, requestedAt: at(20) }),
				newJourney(org, {
					storeId: storeA,
					requestedAt: at(10),
					origin: "simulation",
				}),
				newJourney(org, { storeId: storeB, requestedAt: at(30) }),
				newJourney(org, { storeId: storeA, requestedAt: at(100) }),
				newJourney(randomUUIDv7(), { storeId: storeA, requestedAt: at(15) }),
			];
			for (const row of rows) await ref.repos.journeys.insert(row);
			const [id0, id1, id2] = rows.map((row) => row.id) as [
				string,
				string,
				string,
			];
			const ids = (list: { id: string }[]) => list.map((j) => j.id);
			const query = { from: at(10), to: at(30) };
			expect(ids(await ref.repos.journeys.facts(org, query))).toEqual([
				id1,
				id0,
				id2,
			]);
			expect(
				ids(
					await ref.repos.journeys.facts(org, { ...query, storeIds: [storeA] }),
				),
			).toEqual([id1, id0]);
			expect(
				ids(
					await ref.repos.journeys.facts(org, { ...query, origin: "station" }),
				),
			).toEqual([id0, id2]);
			expect(await ref.repos.journeys.countByStore(org, storeA)).toBe(3);
			expect(await ref.repos.journeys.countByStore(org, randomUUIDv7())).toBe(
				0,
			);
		});
	});
}
