import type { PageServerLoad } from './$types';
import { listProjectViews } from '#lib/server/services/planning';

export const load: PageServerLoad = async ({ parent }) => {
	const { project, user } = await parent();
	const views = await listProjectViews(project.id, user.id);
	return { views };
};
