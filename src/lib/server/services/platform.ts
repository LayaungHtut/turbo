import { createHash, createHmac, randomBytes } from 'node:crypto';
import { and, desc, eq, ilike, isNull, ne, or } from 'drizzle-orm';
import { PRIORITY_ORDER, STATE_GROUP, type Priority, type StateGroup } from '#lib/constants/plane';
import { db } from '#lib/server/db';
import {
	apiTokens,
	issues,
	notifications,
	pages,
	projects,
	states,
	users,
	webhookLogs,
	webhooks
} from '#lib/server/db/schema';

// ============================================================================
// CRYPTO & SSRF HELPERS (PURE & UNIT-TESTABLE)
// ============================================================================

export function signWebhookPayload(secretKey: string, payloadJson: string): string {
	return createHmac('sha256', secretKey).update(payloadJson).digest('hex');
}

export function generateWebhookSecret(): string {
	return `whsec_${randomBytes(24).toString('hex')}`;
}

export function generateApiTokenValue(): { raw: string; prefix: string; hash: string } {
	const raw = `pk_live_${randomBytes(24).toString('base64url')}`;
	const prefix = raw.slice(0, 14);
	const hash = createHash('sha256').update(raw).digest('hex');
	return { raw, prefix, hash };
}

export function hashApiToken(raw: string): string {
	return createHash('sha256').update(raw).digest('hex');
}

/**
 * Basic SSRF guard rejecting non-HTTP(S) schemes, localhost, and private/link-local IPv4 ranges.
 */
export function isSafeWebhookUrl(rawUrl: string): boolean {
	try {
		const parsed = new URL(rawUrl);
		if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
		const host = parsed.hostname.toLowerCase();
		if (
			host === 'localhost' ||
			host === '::1' ||
			host.endsWith('.local') ||
			host.endsWith('.internal')
		) {
			return false;
		}
		// Block private IPv4 / loopback / cloud metadata IPs
		if (/^127\./.test(host) || /^10\./.test(host) || /^0\./.test(host)) return false;
		if (/^169\.254\./.test(host) || /^192\.168\./.test(host)) return false;
		if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return false;
		return true;
	} catch {
		return false;
	}
}

// ============================================================================
// WORKSPACE ANALYTICS
// ============================================================================

export async function getWorkspaceAnalytics(workspaceId: string) {
	const [allProjects, allIssues] = await Promise.all([
		db
			.select({
				id: projects.id,
				name: projects.name,
				identifier: projects.identifier,
				emoji: projects.emoji
			})
			.from(projects)
			.where(
				and(
					eq(projects.workspaceId, workspaceId),
					isNull(projects.deletedAt),
					isNull(projects.archivedAt)
				)
			),
		db
			.select({
				id: issues.id,
				projectId: issues.projectId,
				priority: issues.priority,
				targetDate: issues.targetDate,
				point: issues.point,
				stateGroup: states.group
			})
			.from(issues)
			.leftJoin(states, eq(issues.stateId, states.id))
			.where(
				and(
					eq(issues.workspaceId, workspaceId),
					isNull(issues.deletedAt),
					isNull(issues.archivedAt),
					eq(issues.isDraft, false)
				)
			)
	]);

	const activeIssues = allIssues.filter((i) => i.stateGroup !== STATE_GROUP.TRIAGE);
	const todayIso = new Date().toISOString().slice(0, 10);

	const byStateGroup: Record<Exclude<StateGroup, 'triage'>, number> = {
		backlog: 0,
		unstarted: 0,
		started: 0,
		completed: 0,
		cancelled: 0
	};

	const byPriority: Record<Priority, number> = {
		urgent: 0,
		high: 0,
		medium: 0,
		low: 0,
		none: 0
	};

	let overdueCount = 0;
	let totalPoints = 0;
	let completedPoints = 0;

	const perProject = new Map<string, { total: number; completed: number; started: number }>();

	for (const item of activeIssues) {
		const group = (item.stateGroup ?? 'backlog') as Exclude<StateGroup, 'triage'>;
		if (group in byStateGroup) byStateGroup[group] += 1;
		byPriority[item.priority] = (byPriority[item.priority] ?? 0) + 1;

		if (
			item.targetDate &&
			item.targetDate < todayIso &&
			group !== STATE_GROUP.COMPLETED &&
			group !== STATE_GROUP.CANCELLED
		) {
			overdueCount += 1;
		}

		if (item.point) {
			totalPoints += item.point;
			if (group === STATE_GROUP.COMPLETED) completedPoints += item.point;
		}

		const p = perProject.get(item.projectId) ?? { total: 0, completed: 0, started: 0 };
		p.total += 1;
		if (group === STATE_GROUP.COMPLETED) p.completed += 1;
		else if (group === STATE_GROUP.STARTED) p.started += 1;
		perProject.set(item.projectId, p);
	}

	const totalIssues = activeIssues.length;
	const completionRate =
		totalIssues > 0 ? Math.round((byStateGroup.completed / totalIssues) * 100) : 0;

	return {
		summary: {
			totalIssues,
			completedIssues: byStateGroup.completed,
			inProgressIssues: byStateGroup.started,
			overdueCount,
			completionRate,
			totalPoints,
			completedPoints
		},
		byStateGroup,
		byPriority: PRIORITY_ORDER.map((priority) => ({
			priority,
			count: byPriority[priority]
		})),
		projects: allProjects.map((proj) => {
			const stats = perProject.get(proj.id) ?? { total: 0, completed: 0, started: 0 };
			return { ...proj, ...stats };
		})
	};
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export async function listUserNotifications(workspaceId: string, userId: string) {
	return db
		.select({
			id: notifications.id,
			title: notifications.title,
			message: notifications.message,
			entityName: notifications.entityName,
			entityIdentifier: notifications.entityIdentifier,
			projectId: notifications.projectId,
			readAt: notifications.readAt,
			createdAt: notifications.createdAt,
			triggeredByName: users.displayName
		})
		.from(notifications)
		.leftJoin(users, eq(notifications.triggeredById, users.id))
		.where(
			and(
				eq(notifications.workspaceId, workspaceId),
				eq(notifications.receiverId, userId),
				isNull(notifications.deletedAt),
				isNull(notifications.archivedAt)
			)
		)
		.orderBy(desc(notifications.createdAt))
		.limit(50);
}

// ============================================================================
// WEBHOOKS & DELIVERY
// ============================================================================

export async function dispatchWorkspaceWebhooks(params: {
	workspaceId: string;
	eventType: 'issue.created' | 'issue.updated' | 'issue.deleted' | 'comment.created';
	payload: Record<string, unknown>;
}) {
	const hooks = await db
		.select()
		.from(webhooks)
		.where(
			and(
				eq(webhooks.workspaceId, params.workspaceId),
				eq(webhooks.isActive, true),
				isNull(webhooks.deletedAt)
			)
		);

	if (hooks.length === 0) return;

	const bodyJson = JSON.stringify({
		event: params.eventType,
		timestamp: new Date().toISOString(),
		data: params.payload
	});

	await Promise.allSettled(
		hooks.map(async (hook) => {
			if (!isSafeWebhookUrl(hook.url)) return;
			const signature = signWebhookPayload(hook.secretKey, bodyJson);
			let statusText = 'network_error';
			let responseSnippet = '';
			try {
				const res = await fetch(hook.url, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						'X-Plane-Event': params.eventType,
						'X-Plane-Signature-256': signature
					},
					body: bodyJson,
					signal: AbortSignal.timeout(8000)
				});
				statusText = String(res.status);
				responseSnippet = (await res.text()).slice(0, 2048);
			} catch (err) {
				responseSnippet = err instanceof Error ? err.message : 'Request failed';
			}

			await db.insert(webhookLogs).values({
				workspaceId: params.workspaceId,
				webhookId: hook.id,
				eventType: params.eventType,
				requestBody: bodyJson.slice(0, 4096),
				responseStatus: statusText,
				responseBody: responseSnippet
			});
		})
	);
}

// ============================================================================
// PUBLIC API V1 TOKEN AUTHENTICATION
// ============================================================================

export async function authenticateApiToken(request: Request, workspaceId: string) {
	const rawKey = request.headers.get('x-api-key')?.trim();
	if (!rawKey) return null;

	const hash = hashApiToken(rawKey);
	const [tokenRow] = await db
		.select()
		.from(apiTokens)
		.where(
			and(
				eq(apiTokens.tokenHash, hash),
				eq(apiTokens.workspaceId, workspaceId),
				eq(apiTokens.isActive, true)
			)
		)
		.limit(1);

	if (!tokenRow) return null;
	if (tokenRow.expiredAt && tokenRow.expiredAt.getTime() < Date.now()) return null;

	await db
		.update(apiTokens)
		.set({ lastUsedAt: new Date() })
		.where(eq(apiTokens.id, tokenRow.id));

	return tokenRow;
}

// ============================================================================
// WORKSPACE GLOBAL SEARCH (FOR CMD+K)
// ============================================================================

export async function searchWorkspace(workspaceId: string, query: string) {
	const pattern = `%${query.trim()}%`;
	const [foundIssues, foundPages] = await Promise.all([
		db
			.select({
				id: issues.id,
				projectId: issues.projectId,
				sequenceId: issues.sequenceId,
				name: issues.name,
				priority: issues.priority,
				projectIdentifier: projects.identifier
			})
			.from(issues)
			.innerJoin(projects, eq(issues.projectId, projects.id))
			.leftJoin(states, eq(issues.stateId, states.id))
			.where(
				and(
					eq(issues.workspaceId, workspaceId),
					isNull(issues.deletedAt),
					ne(states.group, STATE_GROUP.TRIAGE),
					or(ilike(issues.name, pattern), ilike(issues.descriptionStripped, pattern))
				)
			)
			.orderBy(desc(issues.updatedAt))
			.limit(12),
		db
			.select({
				id: pages.id,
				projectId: pages.projectId,
				name: pages.name
			})
			.from(pages)
			.where(
				and(
					eq(pages.workspaceId, workspaceId),
					isNull(pages.deletedAt),
					ilike(pages.name, pattern)
				)
			)
			.orderBy(desc(pages.updatedAt))
			.limit(8)
	]);

	return { issues: foundIssues, pages: foundPages };
}
