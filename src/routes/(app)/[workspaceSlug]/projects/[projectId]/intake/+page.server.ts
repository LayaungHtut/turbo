import type { PageServerLoad } from './$types';
import { listProjectIntake } from '#lib/server/services/planning';

export const load: PageServerLoad = async ({ parent }) => {
	const { project } = await parent();
	const intake = await listProjectIntake(project.id);
	return { intake };
};
