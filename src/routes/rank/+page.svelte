<script lang="ts">
	import RankPanel from '#lib/components/RankPanel.svelte';
	import ShibaIcon from '#lib/components/ShibaIcon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>barking-note · rank</title>
</svelte:head>

<div class="shell">
	<header class="topbar">
		<a href="/" class="brand" aria-label="barking-note" title="barking-note">
			<ShibaIcon size={38} />
		</a>
		<a href="/" class="icon-btn" aria-label="돌아가기" title="돌아가기">
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				<path d="M19 12H5M5 12L11 6M5 12L11 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</a>
	</header>

	<main class="panel-wrap">
		<RankPanel initialMe={data.me} initialLeaderboard={data.leaderboard} />
	</main>
</div>

<style>
	.shell {
		max-width: 520px;
		margin: 0 auto;
		padding: 0.9rem 1.15rem 3.5rem;
	}

	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-bottom: 0.7rem;
		margin-bottom: 1.35rem;
	}

	.brand {
		display: inline-flex;
		transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.brand:hover {
		transform: rotate(-8deg) scale(1.08);
	}

	.icon-btn {
		width: 34px;
		height: 34px;
		display: grid;
		place-items: center;
		text-decoration: none;
		background: rgba(255, 253, 247, 0.85);
		border: 1px solid var(--line);
		border-radius: 999px;
		color: #44403c;
	}

	.icon-btn:hover {
		background: #fffdf7;
		color: var(--ink);
	}

	.panel-wrap {
		min-height: 420px;
	}
</style>
