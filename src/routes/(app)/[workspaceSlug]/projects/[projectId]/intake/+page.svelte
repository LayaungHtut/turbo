<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { INTAKE_STATUS, INTAKE_STATUS_LABELS, type IntakeStatus } from '#lib/constants/plane';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let title = $state('');

	async function submitIntake() {
		if (!title.trim()) return;
		const res = await fetch(
			`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/intake`,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: title })
			}
		);
		if (res.ok) {
			title = '';
			await invalidateAll();
		}
	}

	async function setStatus(intakeId: string, status: IntakeStatus) {
		await fetch(`/api/workspaces/${data.workspace.slug}/projects/${data.project.id}/intake`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ intakeId, status })
		});
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{data.project.name} · Intake</title>
</svelte:head>

<div class="flex-1 overflow-y-auto p-6">
	<header class="mb-6 flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-lg font-semibold text-white">Intake (Triage)</h1>
			<p class="text-xs text-zinc-400">
				Review incoming requests before accepting them onto the project board
			</p>
		</div>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				submitIntake();
			}}
			class="flex items-center gap-2"
		>
			<input
				type="text"
				required
				bind:value={title}
				placeholder="Report a bug or request..."
				class="w-64 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white"
			/>
			<button
				type="submit"
				class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
			>
				+ Submit to Intake
			</button>
		</form>
	</header>

	<div class="space-y-3">
		{#each data.intake as item (item.intake.id)}
			<div
				class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/50 px-5 py-4"
			>
				<div>
					<div class="flex items-center gap-2">
						<span class="font-mono text-xs text-zinc-400">
							{data.project.identifier}-{item.issue.sequenceId}
						</span>
						<span class="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
							{INTAKE_STATUS_LABELS[item.intake.status as IntakeStatus] ?? 'Pending'}
						</span>
					</div>
					<p class="mt-1 text-sm font-medium text-white">{item.issue.name}</p>
				</div>

				<div class="flex items-center gap-2">
					<button
						type="button"
						onclick={() => setStatus(item.intake.id, INTAKE_STATUS.ACCEPTED)}
						class="rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30"
					>
						Accept
					</button>
					<button
						type="button"
						onclick={() => setStatus(item.intake.id, INTAKE_STATUS.SNOOZED)}
						class="rounded-lg bg-amber-600/20 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-600/30"
					>
						Snooze
					</button>
					<button
						type="button"
						onclick={() => setStatus(item.intake.id, INTAKE_STATUS.REJECTED)}
						class="rounded-lg bg-red-600/20 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-600/30"
					>
						Reject
					</button>
				</div>
			</div>
		{:else}
			<p class="text-sm text-zinc-500">Intake queue is clear.</p>
		{/each}
	</div>
</div>
