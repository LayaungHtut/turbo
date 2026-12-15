import type { PageServerLoad } from './$types';
import { listProjectCycles } from '#lib/server/services/planning';

export const load: PageServerLoad = async ({ parent }) => {
	const { project } = await parent();
	const cycles = await listProjectCycles(project.id);
	return { cycles };
};
