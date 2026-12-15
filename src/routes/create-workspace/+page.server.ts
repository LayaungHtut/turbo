import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createProject, createWorkspace } from '#lib/server/services/workspace';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) throw redirect(303, '/sign-in');
	return { user: locals.user };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		if (!locals.user) throw redirect(303, '/sign-in');
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const slug = String(formData.get('slug') ?? '').trim();

		if (!name) {
			return fail(400, { name, slug, error: 'Workspace name is required.' });
		}

		try {
			const ws = await createWorkspace({ name, slug, ownerId: locals.user.id });
			// Seed a starter project so the user lands directly on a working board
			const starter = await createProject({
				workspaceId: ws.id,
				userId: locals.user.id,
				name: 'Core Engineering',
				identifier: 'ENG',
				emoji: '⚡'
			});
			throw redirect(303, `/${ws.slug}/projects/${starter.id}/issues`);
		} catch (e) {
			if (e && typeof e === 'object' && 'status' in e && 'location' in e) throw e;
			return fail(400, {
				name,
				slug,
				error: e instanceof Error ? e.message : 'Unable to create workspace.'
			});
		}
	}
};
