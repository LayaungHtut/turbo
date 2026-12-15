<svelte:head>
	<title>PlaneKit — SvelteKit Project Management</title>
</svelte:head>

<div class="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 text-zinc-100">
	<div class="max-w-2xl text-center">
		<div
			class="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white shadow-lg shadow-blue-600/30"
		>
			P
		</div>
		<h1 class="text-4xl font-bold tracking-tight text-white sm:text-5xl">
			Project management, rebuilt in SvelteKit
		</h1>
		<p class="mt-4 text-base text-zinc-400">
			Workspaces, Projects, Kanban & List boards, Sprints (Cycles), Epics (Modules), Intake triage,
			and Wiki Pages—powered by Svelte 5, Drizzle ORM, and PostgreSQL.
		</p>
		<div class="mt-8 flex items-center justify-center gap-3">
			<a
				href="/sign-up"
				class="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500"
			>
				Get started
			</a>
			<a
				href="/sign-in"
				class="rounded-lg border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800"
			>
				Sign in
			</a>
		</div>
	</div>
</div>
