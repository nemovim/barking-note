<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { DEFAULT_GRAPH_DEPTH, POLL_INTERVAL_MS, ROOT_THREAD_ID } from '#lib/constants.ts';
	import { makePreview } from '#lib/nemomark.ts';
	import type { GraphResponse, RandomMode, SiteStats, ThreadViewResponse } from '#lib/types.ts';
	import BarkIcon from './BarkIcon.svelte';
	import BranchGraph from './BranchGraph.svelte';
	import RankPanel from './RankPanel.svelte';
	import ShibaIcon from './ShibaIcon.svelte';
	import ShibaShopModal from './ShibaShopModal.svelte';
	import ThreadCard from './ThreadCard.svelte';
	import ThreadComposer from './ThreadComposer.svelte';

	interface Props {
		initialView: ThreadViewResponse;
		initialGraph: GraphResponse | null;
		initialStats: SiteStats;
	}

	let { initialView, initialGraph, initialStats }: Props = $props();

	let viewOverride = $state<ThreadViewResponse | null>(null);
	let graphOverride = $state<GraphResponse | null | undefined>(undefined);
	let statsOverride = $state<SiteStats | null>(null);
	let etagOverride = $state<string | null>(null);
	let sidePanel = $state<'graph' | 'rank' | null>('graph');
	let shopOpen = $state(false);
	let rankRefreshKey = $state(0);
	let jumping = $state(false);

	function togglePanel(panel: 'graph' | 'rank') {
		sidePanel = sidePanel === panel ? null : panel;
	}

	let lastRouteId = $state<string | null>(null);
	$effect(() => {
		const routeId = initialView.main.id;
		if (lastRouteId !== routeId) {
			lastRouteId = routeId;
			viewOverride = null;
			graphOverride = undefined;
			statsOverride = null;
			etagOverride = null;
		}
	});

	const view = $derived(viewOverride ?? initialView);
	const hasHiddenChildren = $derived(view.main.childCount > view.children.length);
	const graph = $derived(graphOverride === undefined ? initialGraph : graphOverride);
	const stats = $derived(statsOverride ?? initialStats);
	const etag = $derived(etagOverride ?? `"${initialView.version}"`);

	const isHome = $derived(page.url.pathname === '/');
	const ogTitle = $derived(
		isHome || view.main.id === ROOT_THREAD_ID
			? 'barking-note'
			: `${makePreview(view.main.content, 36)} · barking-note`
	);
	const ogDesc = $derived(
		isHome ? '아무말이나 짖어대는 무한 시바견 댓글 트리' : makePreview(view.main.content, 100)
	);
	const ogImage = $derived(
		`${page.url.origin}/api/og/${isHome ? ROOT_THREAD_ID : view.main.id}`
	);

	async function navigateToThread(id: string) {
		await goto(`/thread/${id}`);
	}

	async function refreshStats() {
		try {
			const res = await fetch('/api/stats');
			if (res.ok) statsOverride = (await res.json()) as SiteStats;
		} catch {
			// Ignore transient error
		}
	}

	async function handleCreated(createdId: string) {
		rankRefreshKey += 1;
		void refreshStats();
		await navigateToThread(createdId);
	}

	async function refreshCurrent(forceGraph = false, bypassEtag = false) {
		const id = view.main.id;
		try {
			const res = await fetch(`/api/threads/${id}`, {
				headers: !bypassEtag && etag ? { 'If-None-Match': etag } : undefined
			});
			if (res.status === 304) {
				if (forceGraph) await fetchGraph(id);
				return;
			}
			if (!res.ok) return;

			const nextEtag = res.headers.get('etag');
			if (nextEtag) etagOverride = nextEtag;

			viewOverride = (await res.json()) as ThreadViewResponse;
			await fetchGraph(id);
		} catch {
			// Ignore transient polling errors
		}
	}

	async function fetchGraph(centerId: string) {
		const res = await fetch(
			`/api/graph?center=${encodeURIComponent(centerId)}&depth=${DEFAULT_GRAPH_DEPTH}`
		);
		if (!res.ok) return;
		graphOverride = (await res.json()) as GraphResponse;
	}

	async function jumpRandom(mode: RandomMode) {
		if (jumping) return;
		jumping = true;
		try {
			const res = await fetch(
				`/api/threads/random?mode=${mode}&exclude=${encodeURIComponent(view.main.id)}`
			);
			if (!res.ok) return;
			const data = (await res.json()) as { thread: { id: string } };
			await navigateToThread(data.thread.id);
		} finally {
			jumping = false;
		}
	}

	$effect(() => {
		const timer = setInterval(() => {
			if (document.visibilityState === 'visible') {
				refreshCurrent(false);
			}
		}, POLL_INTERVAL_MS);
		return () => clearInterval(timer);
	});
</script>

<svelte:head>
	<title>barking-note</title>
	<meta property="og:title" content={ogTitle} />
	<meta property="og:description" content={ogDesc} />
	<meta property="og:image" content={ogImage} />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="shell">
	<header class="topbar">
		<div class="brand-area">
			<a href="/" class="brand" aria-label="barking-note">
				<ShibaIcon size={38} />
			</a>

			<div class="stats" aria-label="통계">
				<span class="stat" title={`남긴 흔적 ${stats.all.totalNotes} (오늘 +${stats.today.totalNotes})`}>
					<BarkIcon size={14} />
					<span>{stats.all.totalNotes}</span>
					{#if stats.today.totalNotes > 0}
						<span class="delta">+{stats.today.totalNotes}</span>
					{/if}
				</span>

				<span class="stat" title={`시바견 ${stats.all.totalAuthors} (오늘 +${stats.today.totalAuthors})`}>
					<ShibaIcon size={15} mono />
					<span>{stats.all.totalAuthors}</span>
					{#if stats.today.totalAuthors > 0}
						<span class="delta">+{stats.today.totalAuthors}</span>
					{/if}
				</span>

				<span class="stat" title={`깊이 ${stats.all.maxDepth} (오늘 +${stats.today.maxDepth})`}>
					<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
						<path d="M12 4v15M12 19l-4.5-4.5M12 19l4.5-4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
					<span>{stats.all.maxDepth}</span>
					{#if stats.today.maxDepth > 0}
						<span class="delta">+{stats.today.maxDepth}</span>
					{/if}
				</span>
			</div>
		</div>

		<div class="actions">
			{#if view.main.id !== ROOT_THREAD_ID}
				<a href={`/thread/${ROOT_THREAD_ID}`} class="icon-btn" aria-label="처음으로" title="처음으로">
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
						<path d="M12 19V5M12 5L6 11M12 5L18 11" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
				</a>
			{/if}

			<button
				type="button"
				class="icon-btn"
				onclick={() => jumpRandom('leaf')}
				disabled={jumping}
				aria-label="빈 메모로 랜덤 이동"
				title="빈 메모"
			>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
					<path d="M12 20v-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
					<path d="M12 13c-4 0-6.5-2.5-6.5-6 3.5 0 6.5 2 6.5 6Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" />
					<path d="M12 11c0-3.5 2.5-6 6.5-6 0 3.5-2.5 6-6.5 6Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" />
				</svg>
			</button>

			<button
				type="button"
				class="icon-btn"
				onclick={() => jumpRandom('any')}
				disabled={jumping}
				aria-label="랜덤 메모"
				title="랜덤"
			>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
					<rect x="4" y="4" width="16" height="16" rx="3.5" stroke="currentColor" stroke-width="2" />
					<circle cx="9" cy="9" r="1.3" fill="currentColor" />
					<circle cx="15" cy="9" r="1.3" fill="currentColor" />
					<circle cx="12" cy="12" r="1.3" fill="currentColor" />
					<circle cx="9" cy="15" r="1.3" fill="currentColor" />
					<circle cx="15" cy="15" r="1.3" fill="currentColor" />
				</svg>
			</button>

			<button
				type="button"
				class={['icon-btn', { active: shopOpen }]}
				onclick={() => (shopOpen = true)}
				aria-label="시바 상점"
				title="상점"
			>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
					<path
						d="M6 8h12l-1 12H7L6 8Z"
						stroke="currentColor"
						stroke-width="2"
						stroke-linejoin="round"
					/>
					<path
						d="M9 8V6a3 3 0 0 1 6 0v2"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
					/>
				</svg>
			</button>

			<button
				type="button"
				class={['icon-btn', { active: sidePanel === 'rank' }]}
				onclick={() => togglePanel('rank')}
				aria-label="영향력 랭킹 토글"
				title="랭킹"
			>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
					<path
						d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
					<path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
				</svg>
			</button>

			<button
				type="button"
				class={['icon-btn', { active: sidePanel === 'graph' }]}
				onclick={() => togglePanel('graph')}
				aria-label="그래프 토글"
				title="그래프"
			>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
					<circle cx="5" cy="12" r="2.2" stroke="currentColor" stroke-width="1.9" />
					<circle cx="12" cy="5.5" r="2.2" stroke="currentColor" stroke-width="1.9" />
					<circle cx="19" cy="12" r="2.2" stroke="currentColor" stroke-width="1.9" />
					<circle cx="12" cy="18.5" r="2.2" stroke="currentColor" stroke-width="1.9" />
					<path
						d="M6.8 10.4L10.2 7.2M13.8 7.2L17.2 10.4M6.8 13.6L10.2 16.8M7.2 12H16.8"
						stroke="currentColor"
						stroke-width="1.8"
						stroke-linecap="round"
					/>
				</svg>
			</button>
		</div>
	</header>

	<main class={['workspace', { single: sidePanel === null }]}>
		<section class="stream">
			{#key view.main.id}
				<div class="thread-stage">
					{#if view.grandparent}
						<ThreadCard thread={view.grandparent} role="grandparent" onSelect={navigateToThread} />
					{/if}

					{#if view.parent}
						<ThreadCard thread={view.parent} role="parent" onSelect={navigateToThread} />
					{/if}

					<ThreadCard
						thread={view.main}
						role="main"
						parent={view.parent}
						grandparent={view.grandparent}
					/>
				</div>
			{/key}

			<div class="composer-wrap">
				<ThreadComposer parentId={view.main.id} onCreated={handleCreated} />
			</div>

			{#if view.children.length > 0}
				<div class="children">
					{#each view.children as child (child.id)}
						<ThreadCard thread={child} role="child" onSelect={navigateToThread} />
					{/each}
				</div>
				{#if hasHiddenChildren}
					<div class="shuffle-row">
						<button
							type="button"
							class="shuffle-btn"
							onclick={() => refreshCurrent(false, true)}
							title="다른 댓글 보기"
						>
							↻ {view.children.length} / {view.main.childCount}
						</button>
					</div>
				{/if}
			{/if}
		</section>

		{#if sidePanel === 'graph'}
			<aside class="side-aside">
				<BranchGraph {graph} onSelectNode={navigateToThread} />
			</aside>
		{:else if sidePanel === 'rank'}
			<aside class="side-aside">
				<RankPanel
					refreshKey={rankRefreshKey}
					onNicknameChanged={() => refreshCurrent(false, true)}
					onStyleChanged={() => refreshCurrent(false, true)}
					onOpenShop={() => (shopOpen = true)}
				/>
			</aside>
		{/if}
	</main>
</div>

<ShibaShopModal
	open={shopOpen}
	onClose={() => (shopOpen = false)}
	onUpdated={() => {
		rankRefreshKey += 1;
		void refreshCurrent(false, true);
	}}
/>

<style>
	.shell {
		max-width: 1020px;
		margin: 0 auto;
		padding: 0.9rem 1.15rem 3.5rem;
	}

	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding-bottom: 0.7rem;
		margin-bottom: 1.35rem;
	}

	.brand-area {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.brand {
		display: inline-flex;
		align-items: center;
		text-decoration: none;
		transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.brand:hover {
		transform: rotate(-8deg) scale(1.08);
	}

	.stats {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.76rem;
		font-weight: 600;
		color: var(--ink-soft);
		font-variant-numeric: tabular-nums;
		flex-wrap: wrap;
	}

	.stat {
		display: inline-flex;
		align-items: center;
		gap: 0.24rem;
		padding: 0.2rem 0.5rem;
		background: transparent;
		border-radius: 999px;
	}

	.delta {
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--shiba);
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}

	.icon-btn {
		width: 34px;
		height: 34px;
		display: grid;
		place-items: center;
		text-decoration: none;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 999px;
		color: var(--ink-soft);
		cursor: pointer;
		box-shadow: var(--shadow-sm);
		transition:
			background 0.14s ease,
			border-color 0.14s ease,
			color 0.14s ease;
	}

	.icon-btn:hover:not(:disabled) {
		background: var(--surface-muted);
		border-color: var(--line-strong);
		color: var(--ink);
	}

	.icon-btn:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}

	.icon-btn.active {
		background: var(--ink);
		border-color: var(--ink);
		color: #ffffff;
	}

	.icon-btn.active:hover:not(:disabled) {
		background: #403833;
		border-color: #403833;
		color: #ffffff;
	}

	.workspace {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 330px;
		gap: 1.65rem;
		align-items: start;
	}

	.workspace.single {
		grid-template-columns: minmax(0, 620px);
		justify-content: center;
	}

	.stream {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.thread-stage {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}

	.composer-wrap {
		margin-top: 0;
	}

	.children {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.85rem 1rem;
		margin-top: 0.25rem;
	}

	.shuffle-row {
		display: flex;
		justify-content: center;
	}

	.shuffle-btn {
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--ink-soft);
		border-radius: 999px;
		padding: 0.28rem 0.72rem;
		font-size: 0.74rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		cursor: pointer;
		transition:
			background 0.14s ease,
			border-color 0.14s ease,
			color 0.14s ease;
	}

	.shuffle-btn:hover {
		background: var(--surface-muted);
		border-color: var(--line-strong);
		color: var(--ink);
	}

	.side-aside {
		position: sticky;
		top: 1rem;
		height: 380px;
	}

	@media (max-width: 820px) {
		.workspace {
			grid-template-columns: 1fr;
		}

		.side-aside {
			position: static;
			height: 320px;
		}
	}
</style>
