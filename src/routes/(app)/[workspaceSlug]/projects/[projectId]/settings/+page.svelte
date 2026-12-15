<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { ROLE, ROLE_LABELS, STATE_GROUP, type RoleValue, type StateGroup } from '#lib/constants/plane';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let stateName = $state('');
	let stateColor = $state('#6366F1');
	let stateGroup = $state<StateGroup>(STATE_GROUP.UNSTARTED);

	let labelName = $state('');
	let labelColor = $state('#10B981');

	let memberEmail = $state('');
	let memberRole = $state<RoleValue>(ROLE.MEMBER);
	let memberMsg = $state('');

	async function addState() {
		if (!stateName.trim()) return;
		const res = await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/states`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: stateName, color: stateColor, group: stateGroup })
			}
		);
		if (res.ok) {
			stateName = '';
			await invalidateAll();
		}
	}

	async function deleteState(id: string) {
		await fetch(`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/states`, {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id })
		});
		await invalidateAll();
	}

	async function addLabel() {
		if (!labelName.trim()) return;
		const res = await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/labels`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: labelName, color: labelColor })
			}
		);
		if (res.ok) {
			labelName = '';
			await invalidateAll();
		}
	}

	async function deleteLabel(id: string) {
		await fetch(`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/labels`, {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id })
		});
		await invalidateAll();
	}

	async function addMember() {
		if (!memberEmail.trim()) return;
		memberMsg = '';
		const res = await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/members`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email: memberEmail, role: memberRole })
			}
		);
		if (res.ok) {
			memberEmail = '';
			memberMsg = 'Member added.';
			await invalidateAll();
		} else {
			const err = await res.json().catch(() => ({}));
			memberMsg = err.message ?? 'Could not add member.';
		}
	}

	async function togglePublishSpace() {
		const nextPublished = !(data.deployBoard?.isPublished ?? false);
		const res = await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/publish`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ isPublished: nextPublished, isVotesEnabled: true })
			}
		);
		if (res.ok) await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.project.name} · Settings</title>
</svelte:head>

<div class="flex-1 space-y-8 overflow-y-auto p-6">
	<header>
		<h1 class="text-lg font-semibold text-white">Project Settings</h1>
		<p class="text-xs text-zinc-400">
			Configure workflow states, labels, and RBAC members for {data.project.name} ({data.project
				.identifier})
		</p>
	</header>

	<!-- States -->
	<section class="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
		<h2 class="text-sm font-semibold text-white">Workflow States</h2>
		<div class="mt-3 space-y-2">
			{#each data.states as st (st.id)}
				<div
					class="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs"
				>
					<div class="flex items-center gap-2.5">
						<span class="h-2.5 w-2.5 rounded-full" style="background-color: {st.color}"></span>
						<span class="font-medium text-zinc-100">{st.name}</span>
						<span class="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] capitalize text-zinc-400">
							{st.group}
						</span>
					</div>
					<button
						type="button"
						onclick={() => deleteState(st.id)}
						class="text-zinc-500 hover:text-red-400"
					>
						Remove
					</button>
				</div>
			{/each}
		</div>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				addState();
			}}
			class="mt-4 flex flex-wrap items-center gap-2"
		>
			<input
				type="text"
				required
				bind:value={stateName}
				placeholder="New state (e.g. In Review)"
				class="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white"
			/>
			<select
				bind:value={stateGroup}
				class="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs capitalize text-zinc-200"
			>
				<option value="backlog">Backlog</option>
				<option value="unstarted">Unstarted</option>
				<option value="started">Started</option>
				<option value="completed">Completed</option>
				<option value="cancelled">Cancelled</option>
			</select>
			<input type="color" bind:value={stateColor} class="h-8 w-10 rounded border border-zinc-800 bg-zinc-950" />
			<button
				type="submit"
				class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
			>
				+ Add State
			</button>
		</form>
	</section>

	<!-- Labels -->
	<section class="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
		<h2 class="text-sm font-semibold text-white">Labels</h2>
		<div class="mt-3 flex flex-wrap gap-2">
			{#each data.labels as lbl (lbl.id)}
				<div
					class="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1 text-xs text-zinc-200"
				>
					<span class="h-2 w-2 rounded-full" style="background-color: {lbl.color}"></span>
					{lbl.name}
					<button
						type="button"
						onclick={() => deleteLabel(lbl.id)}
						class="text-zinc-500 hover:text-red-400"
					>
						✕
					</button>
				</div>
			{:else}
				<p class="text-xs text-zinc-500">No labels yet.</p>
			{/each}
		</div>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				addLabel();
			}}
			class="mt-4 flex flex-wrap items-center gap-2"
		>
			<input
				type="text"
				required
				bind:value={labelName}
				placeholder="Label name (e.g. Bug)"
				class="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white"
			/>
			<input type="color" bind:value={labelColor} class="h-8 w-10 rounded border border-zinc-800 bg-zinc-950" />
			<button
				type="submit"
				class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
			>
				+ Add Label
			</button>
		</form>
	</section>

	<!-- Members -->
	<section class="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
		<h2 class="text-sm font-semibold text-white">Members & Roles</h2>
		<div class="mt-3 space-y-2">
			{#each data.members as m (m.id)}
				<div
					class="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs"
				>
					<div>
						<span class="font-medium text-zinc-100">{m.user.displayName}</span>
						<span class="ml-2 text-zinc-400">{m.user.email}</span>
					</div>
					<span class="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
						{ROLE_LABELS[m.role as RoleValue] ?? 'Member'}
					</span>
				</div>
			{/each}
		</div>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				addMember();
			}}
			class="mt-4 flex flex-wrap items-center gap-2"
		>
			<input
				type="email"
				required
				bind:value={memberEmail}
				placeholder="user@company.com"
				class="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white"
			/>
			<select
				bind:value={memberRole}
				class="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200"
			>
				<option value={ROLE.ADMIN}>Admin</option>
				<option value={ROLE.MEMBER}>Member</option>
				<option value={ROLE.GUEST}>Guest</option>
			</select>
			<button
				type="submit"
				class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
			>
				Add Member
			</button>
			{#if memberMsg}
				<span class="text-xs text-zinc-400">{memberMsg}</span>
			{/if}
		</form>
	</section>

	<!-- Public Space -->
	<section class="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
		<div class="flex flex-wrap items-center justify-between gap-4">
			<div>
				<h2 class="text-sm font-semibold text-white">Public Space (Roadmap)</h2>
				<p class="mt-1 text-xs text-zinc-400">
					Publish a read-only public roadmap with community upvoting at
					<code class="text-zinc-200">/spaces/{data.workspace.slug}/{data.project.identifier}</code>
				</p>
			</div>
			<div class="flex items-center gap-3">
				{#if data.deployBoard?.isPublished}
					<a
						href="/spaces/{data.workspace.slug}/{data.project.identifier}"
						target="_blank"
						class="text-xs font-medium text-blue-400 hover:text-blue-300"
					>
						Open Public Space →
					</a>
				{/if}
				<button
					type="button"
					onclick={togglePublishSpace}
					class="rounded-lg px-3.5 py-1.5 text-xs font-medium transition {data.deployBoard
						?.isPublished
						? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
						: 'bg-emerald-600 text-white hover:bg-emerald-500'}"
				>
					{data.deployBoard?.isPublished ? 'Unpublish' : 'Publish Space'}
				</button>
			</div>
		</div>
	</section>
</div>
