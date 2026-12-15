import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { listUserWorkspaces } from '#lib/server/services/workspace';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) {
		const workspaces = await listUserWorkspaces(locals.user.id);
		if (workspaces[0]) throw redirect(303, `/${workspaces[0].slug}`);
		throw redirect(303, '/create-workspace');
	}
	return {};
};
