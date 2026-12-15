export type ProjectRealtimeEventType =
	| 'issue.created'
	| 'issue.updated'
	| 'issue.deleted'
	| 'issue.archived'
	| 'comment.created';

export interface ProjectRealtimeEvent {
	type: ProjectRealtimeEventType;
	projectId: string;
	issueId?: string;
	actorId?: string;
	payload?: Record<string, unknown>;
	timestamp: string;
}

type Listener = (event: ProjectRealtimeEvent) => void;

const channels = new Map<string, Set<Listener>>();

export function subscribeProjectEvents(projectId: string, listener: Listener): () => void {
	let listeners = channels.get(projectId);
	if (!listeners) {
		listeners = new Set();
		channels.set(projectId, listeners);
	}
	listeners.add(listener);

	return () => {
		const set = channels.get(projectId);
		if (!set) return;
		set.delete(listener);
		if (set.size === 0) channels.delete(projectId);
	};
}

export function publishProjectEvent(
	event: Omit<ProjectRealtimeEvent, 'timestamp'>
): ProjectRealtimeEvent {
	const full: ProjectRealtimeEvent = {
		...event,
		timestamp: new Date().toISOString()
	};
	const listeners = channels.get(event.projectId);
	if (listeners) {
		for (const listener of listeners) {
			try {
				listener(full);
			} catch {
				// Isolate broken subscriber callbacks
			}
		}
	}
	return full;
}
