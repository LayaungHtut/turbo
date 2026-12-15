import type { PageServerLoad } from './$types';
import { listProjectPages } from '#lib/server/services/planning';

export const load: PageServerLoad = async ({ parent }) => {
	const { project, user } = await parent();
	const pages = await listProjectPages(project.id, user.id);
	return { pages };
};
