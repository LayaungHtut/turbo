<script lang="ts">
	let { open = $bindable(false) }: { open?: boolean } = $props();

	const shortcuts = [
		{ keys: 'C', desc: 'Create new work item' },
		{ keys: '1 – 5', desc: 'Switch layout (Kanban, List, Table, Calendar, Gantt)' },
		{ keys: '⌘K / Ctrl+K', desc: 'Open workspace command palette' },
		{ keys: 'Esc', desc: 'Close drawer/modal or clear multi-select' },
		{ keys: '?', desc: 'Toggle keyboard shortcuts help' }
	];
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
		<button
			type="button"
			aria-label="Close shortcuts"
			class="fixed inset-0 cursor-default"
			onclick={() => (open = false)}
		></button>
		<div class="relative z-10 w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between">
				<h2 class="text-base font-semibold text-white">Keyboard Shortcuts</h2>
				<button
					type="button"
					onclick={() => (open = false)}
					class="text-xs text-zinc-400 hover:text-white"
				>
					✕
				</button>
			</div>
			<ul class="space-y-2.5 text-xs">
				{#each shortcuts as s (s.keys)}
					<li class="flex items-center justify-between gap-4 border-b border-zinc-800/70 pb-2 last:border-0">
						<span class="text-zinc-300">{s.desc}</span>
						<kbd class="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-200">
							{s.keys}
						</kbd>
					</li>
				{/each}
			</ul>
		</div>
	</div>
{/if}
