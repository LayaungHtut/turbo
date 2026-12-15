import type { PageServerLoad } from './$types';
import { listUserNotifications } from '#lib/server/services/platform';

export const load: PageServerLoad = async ({ parent }) => {
	const { workspace, user } = await parent();
	const notifications = await listUserNotifications(workspace.id, user.id);
	return { notifications };
};
