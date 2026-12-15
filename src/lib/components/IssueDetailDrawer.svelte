<script lang="ts">
	import {
		ISSUE_RELATION_TYPE,
		PRIORITY_ORDER,
		type IssueRelationType,
		type Priority
	} from '#lib/constants/plane';
	import type { ProjectIssuesStore } from '#lib/stores/issues.svelte';

	let { store }: { store: ProjectIssuesStore } = $props();

	let issue = $derived(store.selectedIssue);
	let titleDraft = $state('');
	let descDraft = $state('');
	let commentDraft = $state('');
	let subIssueTitle = $state('');
	let relationTargetId = $state('');
	let relationType = $state<IssueRelationType>(ISSUE_RELATION_TYPE.RELATES_TO);

	interface CommentItem {
		id: string;
		commentHtml: string;
		createdAt: string;
		actor: { id: string; displayName: string; username: string } | null;
	}
	interface ActivityItem {
		id: string;
		verb: string;
		field: string | null;
		comment: string;
		createdAt: string;
		actorName: string | null;
	}
	interface RelationItem {
		id: string;
		relationType: IssueRelationType;
		relatedIssueId: string;
		relatedName: string;
		relatedSequenceId: number;
	}
	interface SubIssueItem {
		id: string;
		sequenceId: number;
		name: string;
		stateId: string | null;
		priority: Priority;
	}

	let comments = $state<CommentItem[]>([]);
	let activities = $state<ActivityItem[]>([]);
	let relations = $state<RelationItem[]>([]);
	let subIssues = $state<SubIssueItem[]>([]);
	let reactions = $state<Array<{ reaction: string; count: number; reactedByMe: boolean }>>([]);
	let loadingDetails = $state(false);

	const EMOJI_CHOICES = ['👍', '🚀', '👀', '🔥', '❤️'];

	async function fetchDetails(issueId: string) {
		loadingDetails = true;
		try {
			const [res, reactRes] = await Promise.all([
				fetch(
					`/api/workspaces/${store.workspaceSlug}/projects/${store.projectId}/issues/${issueId}`
				),
				fetch(
					`/api/workspaces/${store.workspaceSlug}/projects/${store.projectId}/issues/${issueId}/reactions`
				)
			]);
			if (res.ok) {
				const data = await res.json();
				comments = data.comments ?? [];
				activities = data.activities ?? [];
				relations = data.relations ?? [];
				subIssues = data.subIssues ?? [];
			}
			if (reactRes.ok) {
				const rData = await reactRes.json();
				reactions = rData.reactions ?? [];
			}
		} finally {
			loadingDetails = false;
		}
	}

	async function toggleReaction(emoji: string) {
		if (!issue) return;
		const res = await fetch(
			`/api/workspaces/${store.workspaceSlug}/projects/${store.projectId}/issues/${issue.id}/reactions`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ reaction: emoji })
			}
		);
		if (res.ok) await fetchDetails(issue.id);
	}

	$effect(() => {
		const current = issue;
		if (!current) return;
		titleDraft = current.name;
		descDraft = current.descriptionHtml.replace(/<[^>]*>/g, '');
		void fetchDetails(current.id);
	});

	async function saveTitle() {
		if (!issue || !titleDraft.trim() || titleDraft === issue.name) return;
		await store.updateIssue(issue.id, { name: titleDraft.trim() });
	}

	async function saveDescription() {
		if (!issue) return;
		const html = `<p>${descDraft.replace(/\n/g, '</p><p>')}</p>`;
		if (html === issue.descriptionHtml) return;
		await store.updateIssue(issue.id, { descriptionHtml: html });
	}

	async function toggleLabel(labelId: string) {
		if (!issue) return;
		const exists = issue.labelIds.includes(labelId);
		const next = exists
			? issue.labelIds.filter((id) => id !== labelId)
			: [...issue.labelIds, labelId];
		await store.updateIssue(issue.id, { labelIds: next });
	}

	async function createSubIssue() {
		if (!issue || !subIssueTitle.trim()) return;
		const created = await store.createIssue({
			name: subIssueTitle.trim(),
			parentId: issue.id,
			stateId: store.states[0]?.id ?? null
		});
		if (created) {
			subIssues = [
				...subIssues,
				{
					id: created.id,
					sequenceId: created.sequenceId,
					name: created.name,
					stateId: created.stateId,
					priority: created.priority
				}
			];
			subIssueTitle = '';
		}
	}

	async function addRelation() {
		if (!issue || !relationTargetId) return;
		const res = await fetch(
			`/api/workspaces/${store.workspaceSlug}/projects/${store.projectId}/issues/${issue.id}/relations`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ relatedIssueId: relationTargetId, relationType })
			}
		);
		if (res.ok) {
			relationTargetId = '';
			await fetchDetails(issue.id);
		}
	}

	async function removeRelation(relationId: string) {
		if (!issue) return;
		await fetch(
			`/api/workspaces/${store.workspaceSlug}/projects/${store.projectId}/issues/${issue.id}/relations`,
			{
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ relationId })
			}
		);
		relations = relations.filter((r) => r.id !== relationId);
	}

	async function archiveCurrentIssue() {
		if (!issue) return;
		const res = await fetch(
			`/api/workspaces/${store.workspaceSlug}/projects/${store.projectId}/issues/${issue.id}/archive`,
			{ method: 'POST' }
		);
		if (res.ok) {
			delete store.issuesMap[issue.id];
			store.selectedIssueId = null;
		}
	}

	async function submitComment() {
		if (!issue || !commentDraft.trim()) return;
		const res = await fetch(
			`/api/workspaces/${store.workspaceSlug}/projects/${store.projectId}/issues/${issue.id}/comments`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ commentHtml: `<p>${commentDraft.trim()}</p>` })
			}
		);
		if (res.ok) {
			const { comment } = (await res.json()) as { comment: CommentItem };
			comments = [...comments, comment];
			commentDraft = '';
		}
	}

	let relatableIssues = $derived(store.allIssues.filter((i) => i.id !== issue?.id));
</script>

{#if issue}
	<div class="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-xs">
		<button
			type="button"
			aria-label="Close drawer"
			class="flex-1 cursor-default"
			onclick={() => (store.selectedIssueId = null)}
		></button>

		<aside
			class="flex h-full w-full max-w-2xl flex-col border-l border-zinc-800 bg-zinc-950 text-zinc-100 shadow-2xl"
		>
			<header class="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
				<span class="font-mono text-xs font-semibold text-zinc-400">
					{store.projectIdentifier}-{issue.sequenceId}
				</span>
				<div class="flex items-center gap-2">
					<button
						type="button"
						onclick={archiveCurrentIssue}
						class="rounded px-2.5 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
					>
						Archive
					</button>
					<button
						type="button"
						onclick={() => store.deleteIssue(issue.id)}
						class="rounded px-2.5 py-1 text-xs text-red-400 hover:bg-red-500/10"
					>
						Delete
					</button>
					<button
						type="button"
						onclick={() => (store.selectedIssueId = null)}
						class="rounded px-2 py-1 text-sm text-zinc-400 hover:bg-zinc-800 hover:text-white"
					>
						✕
					</button>
				</div>
			</header>

			<div class="flex-1 space-y-6 overflow-y-auto px-6 py-5">
				<input
					type="text"
					bind:value={titleDraft}
					onblur={saveTitle}
					class="w-full border-0 bg-transparent p-0 text-xl font-semibold text-white focus:ring-0"
				/>

				<!-- Emoji Reactions -->
				<div class="flex flex-wrap items-center gap-1.5">
					{#each EMOJI_CHOICES as emoji (emoji)}
						{@const existing = reactions.find((r) => r.reaction === emoji)}
						<button
							type="button"
							onclick={() => toggleReaction(emoji)}
							class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition {existing?.reactedByMe
								? 'border-blue-500/60 bg-blue-500/15 text-blue-200'
								: 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700'}"
						>
							<span>{emoji}</span>
							{#if existing && existing.count > 0}
								<span class="text-[11px]">{existing.count}</span>
							{/if}
						</button>
					{/each}
				</div>

				<div class="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 sm:grid-cols-5">
					<label class="block">
						<span class="mb-1 block text-[11px] font-medium text-zinc-400">State</span>
						<select
							value={issue.stateId ?? ''}
							onchange={(e) =>
								store.updateIssue(issue.id, { stateId: e.currentTarget.value || null })}
							class="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
						>
							{#each store.states as st (st.id)}
								<option value={st.id}>{st.name}</option>
							{/each}
						</select>
					</label>

					<label class="block">
						<span class="mb-1 block text-[11px] font-medium text-zinc-400">Priority</span>
						<select
							value={issue.priority}
							onchange={(e) =>
								store.updateIssue(issue.id, { priority: e.currentTarget.value as Priority })}
							class="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs capitalize text-zinc-100"
						>
							{#each PRIORITY_ORDER as p (p)}
								<option value={p}>{p}</option>
							{/each}
						</select>
					</label>

					<label class="block">
						<span class="mb-1 block text-[11px] font-medium text-zinc-400">Start Date</span>
						<input
							type="date"
							value={issue.startDate ?? ''}
							onchange={(e) =>
								store.updateIssue(issue.id, { startDate: e.currentTarget.value || null })}
							class="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
						/>
					</label>

					<label class="block">
						<span class="mb-1 block text-[11px] font-medium text-zinc-400">Due Date</span>
						<input
							type="date"
							value={issue.targetDate ?? ''}
							onchange={(e) =>
								store.updateIssue(issue.id, { targetDate: e.currentTarget.value || null })}
							class="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
						/>
					</label>

					<label class="block">
						<span class="mb-1 block text-[11px] font-medium text-zinc-400">Points</span>
						<input
							type="number"
							min="0"
							max="100"
							value={issue.point ?? ''}
							onchange={(e) =>
								store.updateIssue(issue.id, {
									point: e.currentTarget.value ? Number(e.currentTarget.value) : null
								})}
							class="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
						/>
					</label>
				</div>

				<!-- Labels -->
				{#if store.labels.length > 0}
					<div>
						<span class="mb-1.5 block text-xs font-medium text-zinc-400">Labels</span>
						<div class="flex flex-wrap gap-1.5">
							{#each store.labels as lbl (lbl.id)}
								{@const active = issue.labelIds.includes(lbl.id)}
								<button
									type="button"
									onclick={() => toggleLabel(lbl.id)}
									class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs transition {active
										? 'border-blue-500/60 bg-blue-500/15 text-white'
										: 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700'}"
								>
									<span class="h-2 w-2 rounded-full" style="background-color: {lbl.color}"></span>
									{lbl.name}
								</button>
							{/each}
						</div>
					</div>
				{/if}

				<div>
					<label for="issue-desc" class="mb-1.5 block text-xs font-medium text-zinc-400">
						Description
					</label>
					<textarea
						id="issue-desc"
						rows="4"
						bind:value={descDraft}
						onblur={saveDescription}
						placeholder="Add a detailed description..."
						class="w-full rounded-lg border border-zinc-800 bg-zinc-900/60 p-3 text-sm text-zinc-100 placeholder-zinc-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
					></textarea>
				</div>

				<!-- Sub-issues -->
				<section class="space-y-2.5 border-t border-zinc-800 pt-5">
					<h4 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">
						Sub-issues ({subIssues.length})
					</h4>
					{#each subIssues as sub (sub.id)}
						<button
							type="button"
							onclick={() => (store.selectedIssueId = sub.id)}
							class="flex w-full items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/40 px-3 py-2 text-left text-xs hover:border-zinc-700"
						>
							<span class="truncate text-zinc-200">
								<span class="mr-2 font-mono text-zinc-500">
									{store.projectIdentifier}-{sub.sequenceId}
								</span>
								{sub.name}
							</span>
							<span class="capitalize text-zinc-400">{sub.priority}</span>
						</button>
					{/each}
					<form
						onsubmit={(e) => {
							e.preventDefault();
							createSubIssue();
						}}
						class="flex gap-2"
					>
						<input
							type="text"
							bind:value={subIssueTitle}
							placeholder="Add a sub-issue..."
							class="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white placeholder-zinc-500"
						/>
						<button
							type="submit"
							class="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
						>
							+ Sub-issue
						</button>
					</form>
				</section>

				<!-- Relations -->
				<section class="space-y-2.5 border-t border-zinc-800 pt-5">
					<h4 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">
						Relations ({relations.length})
					</h4>
					{#each relations as rel (rel.id)}
						<div
							class="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/40 px-3 py-2 text-xs"
						>
							<button
								type="button"
								onclick={() => (store.selectedIssueId = rel.relatedIssueId)}
								class="truncate text-left text-zinc-200 hover:text-blue-400"
							>
								<span class="mr-2 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
									{rel.relationType.replace('_', ' ')}
								</span>
								<span class="mr-1.5 font-mono text-zinc-500">
									{store.projectIdentifier}-{rel.relatedSequenceId}
								</span>
								{rel.relatedName}
							</button>
							<button
								type="button"
								onclick={() => removeRelation(rel.id)}
								class="text-zinc-500 hover:text-red-400"
							>
								✕
							</button>
						</div>
					{/each}
					{#if relatableIssues.length > 0}
						<form
							onsubmit={(e) => {
								e.preventDefault();
								addRelation();
							}}
							class="flex flex-wrap gap-2"
						>
							<select
								bind:value={relationType}
								class="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200"
							>
								<option value="relates_to">Relates to</option>
								<option value="blocked_by">Blocked by</option>
								<option value="duplicate">Duplicate of</option>
								<option value="start_before">Start before</option>
								<option value="finish_before">Finish before</option>
							</select>
							<select
								bind:value={relationTargetId}
								class="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200"
							>
								<option value="">Select work item...</option>
								{#each relatableIssues as candidate (candidate.id)}
									<option value={candidate.id}>
										{store.projectIdentifier}-{candidate.sequenceId}: {candidate.name}
									</option>
								{/each}
							</select>
							<button
								type="submit"
								class="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
							>
								Link
							</button>
						</form>
					{/if}
				</section>

				<!-- Comments -->
				<section class="space-y-3 border-t border-zinc-800 pt-5">
					<h4 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">Comments</h4>
					{#if loadingDetails}
						<p class="text-xs text-zinc-500">Loading...</p>
					{:else}
						{#each comments as c (c.id)}
							<div class="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
								<div class="mb-1 flex items-center justify-between text-xs text-zinc-400">
									<span class="font-medium text-zinc-200">{c.actor?.displayName ?? 'User'}</span>
									<span>{new Date(c.createdAt).toLocaleString()}</span>
								</div>
								<p class="text-sm text-zinc-200">{c.commentHtml.replace(/<[^>]*>/g, '')}</p>
							</div>
						{/each}
					{/if}

					<form
						onsubmit={(e) => {
							e.preventDefault();
							submitComment();
						}}
						class="flex gap-2"
					>
						<input
							type="text"
							bind:value={commentDraft}
							placeholder="Write a comment..."
							class="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
						/>
						<button
							type="submit"
							class="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
						>
							Comment
						</button>
					</form>
				</section>

				{#if activities.length > 0}
					<section class="space-y-2 border-t border-zinc-800 pt-5">
						<h4 class="text-xs font-semibold uppercase tracking-wider text-zinc-400">Activity</h4>
						<ul class="space-y-1.5 text-xs text-zinc-400">
							{#each activities as act (act.id)}
								<li>
									<span class="font-medium text-zinc-200">{act.actorName ?? 'Someone'}</span>
									{act.comment}
									<span class="text-zinc-500">· {new Date(act.createdAt).toLocaleDateString()}</span>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</div>
		</aside>
	</div>
{/if}
