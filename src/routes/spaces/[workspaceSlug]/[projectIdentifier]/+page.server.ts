import { error } from '@sveltejs/kit';
import { and, asc, eq, isNull, ne } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { STATE_GROUP } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import { deployBoards, issues, issueVotes, projects, states, workspaces } from '#lib/server/db/schema';

export const load: PageServerLoad = async ({ locals, params }) => {
	const [workspace] = await db
		.select({ id: workspaces.id, name: workspaces.name, slug: workspaces.slug })
		.from(workspaces)
		.where(and(eq(workspaces.slug, params.workspaceSlug), isNull(workspaces.deletedAt)))
		.limit(1);
	if (!workspace) throw error(404, 'Published space not found');

	const [project] = await db
		.select({
			id: projects.id,
			name: projects.name,
			identifier: projects.identifier,
			description: projects.description,
			emoji: projects.emoji
		})
		.from(projects)
		.where(
			and(
				eq(projects.workspaceId, workspace.id),
				eq(projects.identifier, params.projectIdentifier.toUpperCase()),
				isNull(projects.deletedAt)
			)
		)
		.limit(1);
	if (!project) throw error(404, 'Published space not found');

	const [board] = await db
		.select()
		.from(deployBoards)
		.where(
			and(
				eq(deployBoards.projectId, project.id),
				eq(deployBoards.isPublished, true),
				isNull(deployBoards.deletedAt)
			)
		)
		.limit(1);
	if (!board) throw error(404, 'This project board is not publicly published');

	const [projectStates, publicIssues, votes] = await Promise.all([
		db
			.select()
			.from(states)
			.where(
				and(
					eq(states.projectId, project.id),
					ne(states.group, STATE_GROUP.TRIAGE),
					isNull(states.deletedAt)
				)
			)
			.orderBy(asc(states.sequence)),
		db
			.select({
				id: issues.id,
				sequenceId: issues.sequenceId,
				name: issues.name,
				stateId: issues.stateId,
				priority: issues.priority,
				targetDate: issues.targetDate
			})
			.from(issues)
			.where(
				and(
					eq(issues.projectId, project.id),
					isNull(issues.deletedAt),
					isNull(issues.archivedAt),
					eq(issues.isDraft, false)
				)
			)
			.orderBy(asc(issues.sortOrder)),
		db
			.select({ issueId: issueVotes.issueId, actorId: issueVotes.actorId })
			.from(issueVotes)
			.where(eq(issueVotes.projectId, project.id))
	]);

	const voteCountByIssue = new Map<string, number>();
	const userVotedIds = new Set<string>();
	for (const v of votes) {
		voteCountByIssue.set(v.issueId, (voteCountByIssue.get(v.issueId) ?? 0) + 1);
		if (locals.user && v.actorId === locals.user.id) userVotedIds.add(v.issueId);
	}

	return {
		workspace,
		project,
		board,
		isSignedIn: Boolean(locals.user),
		states: projectStates,
		issues: publicIssues.map((i) => ({
			...i,
			voteCount: voteCountByIssue.get(i.id) ?? 0,
			hasVoted: userVotedIds.has(i.id)
		}))
	};
};
