import { describe, expect, it } from 'vitest';
import { ROLE, STATE_GROUP } from '#lib/constants/plane';
import { hashPassword, verifyPassword } from '#lib/server/auth';
import { hasEffectiveRole, isIssueHiddenFromGuest } from '#lib/server/permissions';
import { publishProjectEvent, subscribeProjectEvents } from '#lib/server/realtime';
import { resolveCompletedAt } from '#lib/server/services/issue';
import {
	generateApiTokenValue,
	hashApiToken,
	isSafeWebhookUrl,
	signWebhookPayload
} from '#lib/server/services/platform';
import { computeCycleBurndown } from '#lib/utils/burndown';
import { buildMonthGrid, computeGanttBarSpan } from '#lib/utils/calendar';
import { issuesToCsv, parseWorkItemKey, toCsvCell } from '#lib/utils/export';
import { renderSafeMarkdown } from '#lib/utils/markdown';
import {
	computeInsertedSortOrder,
	DEFAULT_SORT_ORDER,
	slugify,
	SORT_ORDER_STEP,
	stripHtmlTags,
	uuidToAdvisoryLockKey
} from '#lib/utils/ordering';

describe('Plane fractional ordering & utilities', () => {
	it('computes midpoint between two neighbors', () => {
		expect(computeInsertedSortOrder(10000, 20000)).toBe(15000);
	});

	it('appends with +10000 step when only prev exists', () => {
		expect(computeInsertedSortOrder(65535, null)).toBe(65535 + SORT_ORDER_STEP);
	});

	it('prepends with -10000 step when only next exists', () => {
		expect(computeInsertedSortOrder(null, 65535)).toBe(65535 - SORT_ORDER_STEP);
	});

	it('falls back to DEFAULT_SORT_ORDER when empty', () => {
		expect(computeInsertedSortOrder(null, null)).toBe(DEFAULT_SORT_ORDER);
	});

	it('maps UUID deterministically to a 32-bit signed integer lock key', () => {
		const key = uuidToAdvisoryLockKey('550e8400-e29b-41d4-a716-446655440000');
		expect(Number.isInteger(key)).toBe(true);
		expect(key).toBe(uuidToAdvisoryLockKey('550e8400-e29b-41d4-a716-446655440000'));
	});

	it('strips HTML tags and slugifies cleanly', () => {
		expect(stripHtmlTags('<p>Hello <strong>World</strong></p>')).toBe('Hello World');
		expect(slugify('  Acme Corp! 2026 ')).toBe('acme-corp-2026');
	});
});

describe('Plane 3-tier RBAC & guest isolation', () => {
	it('allows workspace admins to inherit project admin rights', () => {
		expect(
			hasEffectiveRole({
				allowedRoles: [ROLE.ADMIN],
				workspaceRole: ROLE.ADMIN,
				projectRole: ROLE.GUEST,
				level: 'PROJECT'
			})
		).toBe(true);
	});

	it('denies guest mutation on member/admin endpoints', () => {
		expect(
			hasEffectiveRole({
				allowedRoles: [ROLE.ADMIN, ROLE.MEMBER],
				workspaceRole: ROLE.GUEST,
				projectRole: ROLE.GUEST,
				level: 'PROJECT'
			})
		).toBe(false);
	});

	it('hides other users issues from restricted project guests', () => {
		expect(
			isIssueHiddenFromGuest({
				projectRole: ROLE.GUEST,
				workspaceRole: ROLE.GUEST,
				guestViewAllFeatures: false,
				issueCreatedById: 'user-a',
				userId: 'user-b'
			})
		).toBe(true);

		expect(
			isIssueHiddenFromGuest({
				projectRole: ROLE.GUEST,
				workspaceRole: ROLE.GUEST,
				guestViewAllFeatures: false,
				issueCreatedById: 'user-b',
				userId: 'user-b'
			})
		).toBe(false);
	});
});

describe('State completion sync & password crypto', () => {
	it('sets completedAt when moving to COMPLETED and clears otherwise', () => {
		const doneAt = resolveCompletedAt(STATE_GROUP.COMPLETED, null);
		expect(doneAt).toBeInstanceOf(Date);
		expect(resolveCompletedAt(STATE_GROUP.STARTED, doneAt)).toBeNull();
	});

	it('hashes and verifies passwords with scrypt', () => {
		const hash = hashPassword('super-secret-password');
		expect(verifyPassword('super-secret-password', hash)).toBe(true);
		expect(verifyPassword('wrong-password', hash)).toBe(false);
	});
});

describe('Calendar & Gantt date calculations', () => {
	it('builds a 42-cell month grid with correct inCurrentMonth flags', () => {
		const cells = buildMonthGrid(2026, 0); // January 2026
		expect(cells).toHaveLength(42);
		const janDays = cells.filter((c) => c.inCurrentMonth);
		expect(janDays).toHaveLength(31);
		expect(janDays[0]?.isoDate).toBe('2026-01-01');
		expect(janDays[30]?.isoDate).toBe('2026-01-31');
	});

	it('computes Gantt bar percentage span inside window and returns null outside', () => {
		const span = computeGanttBarSpan({
			startDate: '2026-01-08',
			targetDate: '2026-01-14',
			windowStartIso: '2026-01-01',
			windowDays: 28
		});
		expect(span).not.toBeNull();
		expect(span!.leftPct).toBeCloseTo(25, 1);
		expect(span!.widthPct).toBeCloseTo(25, 1);

		const outOfRange = computeGanttBarSpan({
			startDate: '2026-03-01',
			targetDate: '2026-03-05',
			windowStartIso: '2026-01-01',
			windowDays: 28
		});
		expect(outOfRange).toBeNull();
	});
});

describe('Phase 3 platform security & webhooks', () => {
	it('produces deterministic HMAC-SHA256 webhook signatures', () => {
		const sig1 = signWebhookPayload('whsec_test', '{"event":"issue.created"}');
		const sig2 = signWebhookPayload('whsec_test', '{"event":"issue.created"}');
		const sig3 = signWebhookPayload('whsec_other', '{"event":"issue.created"}');
		expect(sig1).toHaveLength(64);
		expect(sig1).toBe(sig2);
		expect(sig1).not.toBe(sig3);
	});

	it('blocks SSRF localhost/private webhook URLs and allows public HTTPS URLs', () => {
		expect(isSafeWebhookUrl('https://hooks.example.com/plane')).toBe(true);
		expect(isSafeWebhookUrl('http://localhost:8000/hook')).toBe(false);
		expect(isSafeWebhookUrl('http://127.0.0.1/hook')).toBe(false);
		expect(isSafeWebhookUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
		expect(isSafeWebhookUrl('http://192.168.1.5/hook')).toBe(false);
		expect(isSafeWebhookUrl('http://10.0.0.1/hook')).toBe(false);
		expect(isSafeWebhookUrl('file:///etc/passwd')).toBe(false);
	});

	it('generates prefixed API tokens with matching SHA-256 hash', () => {
		const tok = generateApiTokenValue();
		expect(tok.raw.startsWith('pk_live_')).toBe(true);
		expect(tok.prefix).toBe(tok.raw.slice(0, 14));
		expect(hashApiToken(tok.raw)).toBe(tok.hash);
	});
});

describe('Phase 4 short-key parsing & CSV export', () => {
	it('parses valid short keys and rejects malformed keys', () => {
		expect(parseWorkItemKey('ENG-42')).toEqual({ identifier: 'ENG', sequenceId: 42 });
		expect(parseWorkItemKey('eng-7')).toEqual({ identifier: 'ENG', sequenceId: 7 });
		expect(parseWorkItemKey('ENG-0')).toBeNull();
		expect(parseWorkItemKey('invalid')).toBeNull();
	});

	it('escapes commas/quotes and neutralizes CSV formula injection', () => {
		expect(toCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
		expect(toCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
		expect(toCsvCell('+cmd|calc')).toBe("'+cmd|calc");
	});

	it('generates valid RFC-4180 CSV output', () => {
		const csv = issuesToCsv([
			{
				key: 'ENG-1',
				name: 'Ship Phase 4, safely',
				state: 'Done',
				priority: 'high',
				startDate: '2026-01-01',
				targetDate: '2026-01-05',
				point: 5,
				createdAt: '2026-01-01T00:00:00Z'
			}
		]);
		const lines = csv.split('\r\n');
		expect(lines).toHaveLength(2);
		expect(lines[0]).toContain('Key,Title,State,Priority');
		expect(lines[1]).toContain('ENG-1,"Ship Phase 4, safely",Done,high');
	});
});

describe('Phase 5 real-time SSE pub/sub bus', () => {
	it('delivers project events to subscribers and cleans up on unsubscribe', () => {
		const received: string[] = [];
		const unsub = subscribeProjectEvents('proj-1', (evt) => {
			received.push(`${evt.type}:${evt.issueId}`);
		});

		publishProjectEvent({ type: 'issue.created', projectId: 'proj-1', issueId: 'iss-1' });
		publishProjectEvent({ type: 'issue.updated', projectId: 'proj-other', issueId: 'iss-2' });
		unsub();
		publishProjectEvent({ type: 'issue.deleted', projectId: 'proj-1', issueId: 'iss-1' });

		expect(received).toEqual(['issue.created:iss-1']);
	});

	it('isolates failing subscriber callbacks from other listeners', () => {
		const okEvents: string[] = [];
		const u1 = subscribeProjectEvents('proj-iso', () => {
			throw new Error('boom');
		});
		const u2 = subscribeProjectEvents('proj-iso', (evt) => {
			okEvents.push(evt.type);
		});

		publishProjectEvent({ type: 'issue.updated', projectId: 'proj-iso', issueId: 'iss-9' });
		u1();
		u2();

		expect(okEvents).toEqual(['issue.updated']);
	});
});

describe('Phase 6 sprint burndown & safe Markdown renderer', () => {
	it('computes ideal vs actual remaining burndown across a sprint window', () => {
		const pts = computeCycleBurndown({
			startDate: '2026-02-01T00:00:00Z',
			endDate: '2026-02-05T00:00:00Z',
			issues: [
				{ completedAt: '2026-02-02T12:00:00Z' },
				{ completedAt: '2026-02-04T09:00:00Z' },
				{ completedAt: null },
				{ completedAt: null }
			]
		});
		expect(pts).toHaveLength(5);
		expect(pts[0]).toEqual({ date: '2026-02-01', idealRemaining: 4, actualRemaining: 4 });
		expect(pts[1]?.actualRemaining).toBe(3);
		expect(pts[3]?.actualRemaining).toBe(2);
		expect(pts[4]?.idealRemaining).toBe(0);
	});

	it('renders markdown safely and escapes raw HTML script tags', () => {
		const html = renderSafeMarkdown(
			'## Spec\n**Bold** and `code`\n- [x] Done\n<script>alert(1)</script>'
		);
		expect(html).toContain('<h2');
		expect(html).toContain('<strong');
		expect(html).toContain('<code');
		expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
		expect(html).not.toContain('<script>');
	});
});
