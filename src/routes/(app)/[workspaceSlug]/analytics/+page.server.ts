import type { PageServerLoad } from './$types';
import { getWorkspaceAnalytics } from '#lib/server/services/platform';

export const load: PageServerLoad = async ({ parent }) => {
	const { workspace } = await parent();
	const analytics = await getWorkspaceAnalytics(workspace.id);
	return { analytics };
};
