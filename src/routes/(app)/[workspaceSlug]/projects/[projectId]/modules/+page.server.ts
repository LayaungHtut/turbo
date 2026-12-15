import type { PageServerLoad } from './$types';
import { listProjectModules } from '#lib/server/services/planning';

export const load: PageServerLoad = async ({ parent }) => {
	const { project } = await parent();
	const modules = await listProjectModules(project.id);
	return { modules };
};
