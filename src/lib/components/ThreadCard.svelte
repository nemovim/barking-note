<script lang="ts">
	import { makePreview, renderNemomark } from '#lib/nemomark.ts';
	import { createStoryCardBlob } from '#lib/storyCard.ts';
	import type { ThreadDTO } from '#lib/types.ts';
	import ShibaStand from './ShibaStand.svelte';

	interface Props {
		thread: ThreadDTO;
		role: 'grandparent' | 'parent' | 'main' | 'child';
		parent?: ThreadDTO | null;
		grandparent?: ThreadDTO | null;
		onSelect?: (id: string) => void;
	}

	let { thread, role, parent = null, grandparent = null, onSelect }: Props = $props();

	function hashId(id: string): number {
		let h = 2166136261;
		for (let i = 0; i < id.length; i++) {
			h ^= id.charCodeAt(i);
			h = Math.imul(h, 16777619);
		}
		return (h ^ (h >>> 16)) >>> 0;
	}

	const seed = $derived(thread.authorId ?? thread.id);
	const sideRight = $derived((hashId(thread.id) & 1) === 1);
	const shibaSize = $derived(
		role === 'main' ? 62 : role === 'parent' ? 44 : role === 'grandparent' ? 36 : 42
	);

	const extraDescendants = $derived(Math.max(0, thread.subtreeCount - thread.childCount));
	const renderedHtml = $derived(renderNemomark(thread.content));

	let shareOpen = $state(false);
	let copied = $state(false);
	let savingImg = $state(false);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;

	function handleClick(event: MouseEvent) {
		if (role === 'main') return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('a, button')) return;
		onSelect?.(thread.id);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (role === 'main') return;
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			onSelect?.(thread.id);
		}
	}

	async function copyLink() {
		const path = `/thread/${thread.id}`;
		const url = `${window.location.origin}${path}`;
		const text = makePreview(thread.content, 80);

		if (navigator.share) {
			try {
				await navigator.share({ title: 'barking-note', text, url });
				shareOpen = false;
				return;
			} catch (err) {
				if (err instanceof Error && err.name === 'AbortError') return;
			}
		}

		try {
			await navigator.clipboard.writeText(url);
			copied = true;
			clearTimeout(copyTimer);
			copyTimer = setTimeout(() => {
				copied = false;
				shareOpen = false;
			}, 1100);
		} catch {
			// Fallback ignored
		}
	}

	async function shareImage() {
		if (savingImg) return;
		savingImg = true;
		try {
			const blob = await createStoryCardBlob({
				main: thread,
				parent,
				grandparent
			});
			if (!blob) return;
			const filename = `barking-note-${thread.id.slice(0, 8)}.png`;
			const file = new File([blob], filename, { type: 'image/png' });

			if (navigator.canShare?.({ files: [file] })) {
				try {
					await navigator.share({ files: [file], title: 'barking-note' });
					shareOpen = false;
					return;
				} catch (err) {
					if (err instanceof Error && err.name === 'AbortError') return;
				}
			}

			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = filename;
			a.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
			shareOpen = false;
		} finally {
			savingImg = false;
		}
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	class={['utterance', `u-${role}`, { 'side-right': sideRight, clickable: role !== 'main' }]}
	role={role !== 'main' ? 'button' : undefined}
	tabindex={role !== 'main' ? 0 : undefined}
	onclick={handleClick}
	onkeydown={handleKeydown}
>
	<div class="speaker">
		<ShibaStand
			size={shibaSize}
			{seed}
			motionSeed={thread.id}
			flip={sideRight}
			talking={role === 'main'}
			style={thread.authorStyle}
		/>
	</div>

	<article class={['bubble', `role-${role}`]}>
		{#if role === 'main'}
			<span class="depth-stamp" title="깊이">#{thread.depth}</span>
		{/if}

		<div class="body nemomark-body">
			{@html renderedHtml}
		</div>

		<div class="meta">
			<div class="meta-info">
				{#if thread.authorNickname}
					<span class="author">{thread.authorNickname}</span>
				{/if}
				{#if thread.childCount > 0}
					<span
						class={['replies', { hot: thread.subtreeCount >= 5 }]}
						title={extraDescendants > 0
							? `직속 ${thread.childCount} · 전체 ${thread.subtreeCount}`
							: undefined}
					>
						↳ {thread.childCount}{#if extraDescendants > 0}<span class="extra"> +{extraDescendants}</span>{/if}
					</span>
				{/if}
			</div>

			{#if role === 'main'}
				<div class="share-wrap">
					{#if shareOpen}
						<div class="share-menu">
							<button type="button" onclick={copyLink}>
								{copied ? '복사됨 ✓' : '링크'}
							</button>
							<button type="button" onclick={shareImage} disabled={savingImg}>
								{savingImg ? '생성…' : '이미지'}
							</button>
						</div>
					{/if}
					<button
						type="button"
						class={['share-btn', { active: shareOpen || copied }]}
						onclick={(e) => {
							e.stopPropagation();
							shareOpen = !shareOpen;
						}}
						aria-label="공유"
						title="공유"
					>
						{#if copied}
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
								<path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						{:else}
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
								<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
								<path d="M16 7l-4-4-4 4M12 3v13" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						{/if}
					</button>
				</div>
			{/if}
		</div>
	</article>
</div>

<style>
	@keyframes bubble-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@keyframes focus-in {
		from {
			opacity: 0.5;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.utterance {
		display: flex;
		align-items: flex-end;
		gap: 0.65rem;
		animation: bubble-in 0.2s ease-out backwards;
	}

	.utterance.u-child {
		flex: 1 1 215px;
		max-width: 100%;
		min-width: 185px;
	}

	.utterance.u-main {
		gap: 0.85rem;
		animation: focus-in 0.24s ease-out backwards;
	}

	.utterance.u-grandparent {
		animation: bubble-in 0.18s ease-out backwards;
	}

	.utterance.side-right {
		flex-direction: row-reverse;
	}

	.speaker {
		flex-shrink: 0;
		transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.clickable {
		cursor: pointer;
	}

	.clickable:hover .speaker {
		transform: translateY(-3px) rotate(-4deg);
	}

	.clickable.side-right:hover .speaker {
		transform: translateY(-3px) rotate(4deg);
	}

	.bubble {
		position: relative;
		flex: 1;
		min-width: 0;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 16px 16px 16px 4px;
		padding: 0.85rem 1rem 0.68rem;
		box-shadow: var(--shadow-sm);
		backface-visibility: hidden;
		transition:
			box-shadow 0.16s ease,
			border-color 0.16s ease,
			color 0.16s ease,
			background-color 0.16s ease;
	}

	.side-right .bubble {
		border-radius: 16px 16px 4px 16px;
	}

	.role-grandparent {
		background: var(--surface-muted);
		border-color: transparent;
		color: #8c8177;
		padding: 0.55rem 0.9rem 0.48rem;
		box-shadow: none;
	}

	.role-grandparent .body {
		font-size: 0.86rem;
	}

	.role-parent {
		background: #f5f1ea;
		border-color: var(--line);
		color: var(--ink-soft);
		padding: 0.72rem 1rem 0.58rem;
		box-shadow: none;
	}

	/* Editorial hero card */
	.role-main {
		background: var(--surface);
		border: 1.5px solid #2c2623;
		border-radius: 20px 20px 20px 6px;
		padding: 1.35rem 1.25rem 0.85rem;
		min-height: 98px;
		box-shadow: var(--shadow-md);
	}

	.side-right .role-main {
		border-radius: 20px 20px 6px 20px;
	}

	.side-right .depth-stamp {
		right: auto;
		left: 16px;
	}

	.depth-stamp {
		position: absolute;
		top: -11px;
		right: 16px;
		padding: 0.12rem 0.5rem;
		border-radius: 999px;
		background: #fef3c7;
		border: 1.5px solid #2c2623;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.68rem;
		font-weight: 700;
		color: #2c2623;
		line-height: 1.2;
	}

	.role-main .body {
		font-size: 1.07rem;
		font-weight: 500;
		color: var(--ink);
	}

	.clickable:hover .bubble {
		color: var(--ink);
		background: var(--surface);
		border-color: var(--line-strong);
		box-shadow: var(--shadow-hover);
	}

	.meta {
		margin-top: 0.55rem;
		font-size: 0.72rem;
		color: var(--muted);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
	}

	.meta-info {
		display: flex;
		align-items: center;
		gap: 0.42rem;
		flex-wrap: wrap;
	}

	.author {
		font-weight: 500;
		color: var(--ink-soft);
	}

	.replies {
		font-weight: 600;
		color: var(--ink-soft);
	}

	.replies.hot {
		color: var(--shiba);
	}

	.extra {
		font-weight: 400;
		opacity: 0.8;
	}

	.share-wrap {
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}

	.share-menu {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.15rem;
		border-radius: 999px;
		background: var(--surface-muted);
		border: 1px solid var(--line);
	}

	.share-menu button {
		border: none;
		background: transparent;
		padding: 0.18rem 0.5rem;
		border-radius: 999px;
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--ink-soft);
		cursor: pointer;
	}

	.share-menu button:hover:not(:disabled) {
		background: var(--surface);
		color: var(--ink);
	}

	.share-btn {
		width: 28px;
		height: 28px;
		display: grid;
		place-items: center;
		border: 1px solid transparent;
		background: transparent;
		color: var(--muted);
		border-radius: 999px;
		cursor: pointer;
		transition:
			background 0.14s ease,
			color 0.14s ease;
	}

	.share-btn:hover,
	.share-btn.active {
		background: var(--shiba-soft);
		color: var(--shiba);
	}
</style>
