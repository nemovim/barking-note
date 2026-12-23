<script lang="ts">
	import { page } from '$app/state';
	import ShibaIcon from '#lib/components/ShibaIcon.svelte';
</script>

<div class="wrap">
	<div class="card">
		<ShibaIcon size={48} />
		<p class="code">{page.status}</p>
		<a href="/" aria-label="처음으로">←</a>
	</div>
</div>

<style>
	.wrap {
		min-height: 80vh;
		display: grid;
		place-items: center;
		padding: 2rem;
	}

	.card {
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 20px;
		padding: 2rem 2.5rem 1.6rem;
		box-shadow: var(--shadow-md);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.65rem;
	}

	.code {
		margin: 0;
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	a {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		text-decoration: none;
		background: var(--surface-muted);
		color: var(--ink-soft);
		border-radius: 999px;
		font-size: 0.95rem;
	}

	a:hover {
		background: var(--shiba-soft);
		color: var(--shiba);
	}
</style>
