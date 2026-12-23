const WINDOW_MS = 10_000;
const MAX_REQUESTS = 10;
const MAX_KEYS = 1000;

const buckets = new Map<string, number[]>();

function prune(now: number) {
	for (const [key, timestamps] of buckets) {
		const fresh = timestamps.filter((ts) => now - ts < WINDOW_MS);
		if (fresh.length === 0) {
			buckets.delete(key);
		} else {
			buckets.set(key, fresh);
		}
	}
}

export function checkRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
	const now = Date.now();
	if (buckets.size > MAX_KEYS) {
		prune(now);
	}

	const existing = buckets.get(key) ?? [];
	const recent = existing.filter((ts) => now - ts < WINDOW_MS);

	if (recent.length >= MAX_REQUESTS) {
		const oldest = recent[0];
		const retryAfterMs = Math.max(1000, WINDOW_MS - (now - oldest));
		buckets.set(key, recent);
		return { allowed: false, retryAfterSec: Math.ceil(retryAfterMs / 1000) };
	}

	recent.push(now);
	buckets.set(key, recent);
	return { allowed: true, retryAfterSec: 0 };
}
