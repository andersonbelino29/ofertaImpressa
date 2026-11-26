import type { Database } from "@offer-hub/db";
import { escapeLike, keyset } from "@offer-hub/db/pagination";
import { companies } from "@offer-hub/db/schema/store-network";
import { DomainError } from "@offer-hub/kernel";
import {
	and,
	eq,
	getColumns,
	ilike,
	inArray,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import type { CompanyView } from "../../core/companies/company";
import type {
	CompanyFilter,
	CompanyRepository,
	CompanySort,
} from "../../core/ports";
import { mapUniqueViolation, toCompany } from "../mappers";

const SORT_COLUMNS = {
	tradeName: companies.tradeName,
	legalName: companies.legalName,
	createdAt: companies.createdAt,
} as const;

const SORT_VALUE: Record<CompanySort["field"], (c: CompanyView) => string> = {
	tradeName: (c) => c.tradeName,
	legalName: (c) => c.legalName,
	createdAt: (c) => c.createdAt.toISOString(),
};

function filterOf(organizationId: string, filter: CompanyFilter) {
	const search = filter.search?.trim();
	const digits = search?.replace(/[^0-9A-Za-z]/g, "").toUpperCase();
	return and(
		eq(companies.organizationId, organizationId),
		search
			? or(
					ilike(companies.tradeName, `%${escapeLike(search)}%`),
					ilike(companies.legalName, `%${escapeLike(search)}%`),
					digits ? ilike(companies.cnpj, `%${escapeLike(digits)}%`) : undefined,
				)
			: undefined,
		filter.status?.length
			? inArray(companies.status, filter.status)
			: undefined,
	);
}

export function createCompanyRepository(db: Database): CompanyRepository {
	// raw names: inside a subquery Drizzle would leave the columns unqualified
	const storeCount = sql<number>`(select count(*)::int from "stores" as s where s."company_id" = "companies"."id")`;

	const select = (where: SQL | undefined) =>
		db
			.select({ ...getColumns(companies), storeCount })
			.from(companies)
			.where(where);

	const toView = (
		row: Awaited<ReturnType<typeof select>>[number],
	): CompanyView => ({
		...toCompany(row),
		storeCount: Number(row.storeCount),
	});

	return {
		async findById(organizationId, id) {
			const [row] = await select(
				and(eq(companies.organizationId, organizationId), eq(companies.id, id)),
			).limit(1);
			return row ? toView(row) : null;
		},

		async findByCnpj(organizationId, cnpj) {
			const [row] = await db
				.select()
				.from(companies)
				.where(
					and(
						eq(companies.organizationId, organizationId),
						eq(companies.cnpj, cnpj),
					),
				)
				.limit(1);
			return row ? toCompany(row) : null;
		},

		async list(organizationId, filter, sort, page) {
			const k = keyset(
				sort,
				SORT_COLUMNS[sort.field],
				companies.id,
				page,
				sort.field === "createdAt" ? (value) => new Date(value) : undefined,
			);
			const rows = await select(and(filterOf(organizationId, filter), k.where))
				.orderBy(...k.orderBy)
				.limit(k.take);
			return k.result(rows.map(toView), SORT_VALUE[sort.field]);
		},

		async countByStatus(organizationId) {
			const rows = await db
				.select({ status: companies.status, count: sql<number>`count(*)::int` })
				.from(companies)
				.where(eq(companies.organizationId, organizationId))
				.groupBy(companies.status);
			const counts = { active: 0, inactive: 0 };
			for (const row of rows) counts[row.status] = Number(row.count);
			return counts;
		},

		async insert(company) {
			try {
				const [row] = await db.insert(companies).values(company).returning();
				return toCompany(row as typeof companies.$inferSelect);
			} catch (error) {
				throw mapUniqueViolation(error);
			}
		},

		async update(organizationId, id, patch) {
			let row: typeof companies.$inferSelect | undefined;
			try {
				[row] = await db
					.update(companies)
					.set(patch)
					.where(
						and(
							eq(companies.organizationId, organizationId),
							eq(companies.id, id),
						),
					)
					.returning();
			} catch (error) {
				throw mapUniqueViolation(error);
			}
			if (!row) throw DomainError.notFound("company", id);
			return toCompany(row);
		},

		async delete(organizationId, id) {
			await db
				.delete(companies)
				.where(
					and(
						eq(companies.organizationId, organizationId),
						eq(companies.id, id),
					),
				);
		},
	};
}
