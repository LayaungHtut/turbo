import { and, desc, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { apiTokens } from '#lib/server/db/schema';

export const load: PageServerLoad = async ({ parent }) => {
	const { workspace, user } = await parent();
	const tokens = await db
		.select({
			id: apiTokens.id,
			label: apiTokens.label,
			tokenPrefix: apiTokens.tokenPrefix,
			lastUsedAt: apiTokens.lastUsedAt,
			createdAt: apiTokens.createdAt
		})
		.from(apiTokens)
		.where(and(eq(apiTokens.workspaceId, workspace.id), eq(apiTokens.userId, user.id)))
		.orderBy(desc(apiTokens.createdAt));

	return { tokens };
};
