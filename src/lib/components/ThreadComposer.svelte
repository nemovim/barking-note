<script lang="ts">
	import { MAX_CONTENT_LENGTH } from '#lib/constants.ts';
	import BarkIcon from './BarkIcon.svelte';

	interface Props {
		parentId: string;
		onCreated: (createdId: string) => Promise<void> | void;
	}

	let { parentId, onCreated }: Props = $props();

	let content = $state('');
	let submitting = $state(false);
	let errorMessage = $state('');
	let textareaEl: HTMLTextAreaElement | undefined = $state();

	const remaining = $derived(MAX_CONTENT_LENGTH - content.length);
	const canSubmit = $derived(content.trim().length > 0 && remaining >= 0 && !submitting);

	function resizeTextarea() {
		if (!textareaEl) return;
		textareaEl.style.height = 'auto';
		textareaEl.style.height = `${textareaEl.scrollHeight}px`;
	}

	$effect(() => {
		void content;
		resizeTextarea();
	});

	const BARK_WORDS = ['멍', '왈', '왕', '컹', '낑', '킁', '깽', '그르릉', '으르렁', '깨갱', '헉'];
	const ENDINGS = ['!', '!!', '?!', '?', '~', '…', ''];

	function randInt(min: number, max: number): number {
		return min + Math.floor(Math.random() * (max - min + 1));
	}

	function pick<T>(arr: readonly T[]): T {
		return arr[Math.floor(Math.random() * arr.length)];
	}

	function makeBarkChunk(): string {
		const roll = Math.random();
		if (roll < 0.14) {
			return '아' + '우'.repeat(randInt(1, 3));
		}
		if (roll < 0.24) {
			return '크' + '르'.repeat(randInt(1, 2)) + '릉';
		}
		const word = pick(BARK_WORDS);
		const repeat = word.length === 1 ? (Math.random() < 0.8 ? randInt(1, 2) : 3) : 1;
		return word.repeat(repeat);
	}

	function pickRandomBark(): string {
		const count = Math.random() < 0.7 ? 1 : 2;
		const chunks: string[] = [];

		for (let i = 0; i < count; i++) {
			const chunk = makeBarkChunk();
			const sep = i < count - 1 ? (Math.random() < 0.25 ? pick(['!', '…', '~']) + ' ' : ' ') : '';
			const candidate = chunks.join('') + chunk + sep;
			if (chunks.length > 0 && candidate.length > 14) break;
			chunks.push(chunk + sep);
		}

		const body = chunks.join('').trimEnd().replace(/[\s]+$/, '');
		const ending = pick(ENDINGS);
		return (body + ending).slice(0, MAX_CONTENT_LENGTH) || '멍!';
	}

	async function submitText(text: string, clearDraft: boolean) {
		if (submitting || !text) return;
		submitting = true;
		errorMessage = '';

		try {
			const res = await fetch('/api/threads', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					parentId,
					content: text
				})
			});

			if (!res.ok) {
				const payload = (await res.json().catch(() => null)) as { error?: string } | null;
				errorMessage = payload?.error ?? '!';
				return;
			}

			const payload = (await res.json()) as { thread: { id: string } };
			if (clearDraft) content = '';
			await onCreated(payload.thread.id);
		} catch {
			errorMessage = '!';
		} finally {
			submitting = false;
		}
	}

	async function submit() {
		if (!canSubmit) return;
		await submitText(content.trim(), true);
	}

	async function quickBark() {
		if (submitting) return;
		await submitText(pickRandomBark(), false);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
			event.preventDefault();
			submit();
		}
	}
</script>

<form
	class="composer"
	onsubmit={(e) => {
		e.preventDefault();
		submit();
	}}
>
	<textarea
		bind:this={textareaEl}
		bind:value={content}
		onkeydown={handleKeydown}
		oninput={resizeTextarea}
		maxlength={MAX_CONTENT_LENGTH}
		placeholder="…"
		rows="1"
		aria-label="새 흔적"
		disabled={submitting}
	></textarea>

	<div class="bar">
		{#if errorMessage}
			<span class="error">{errorMessage}</span>
		{:else}
			<span class={['counter', { warn: remaining < 25 }]}>{content.length}/{MAX_CONTENT_LENGTH}</span>
		{/if}
		<div class="btn-group">
			<button
				type="button"
				class="bark-btn"
				onclick={quickBark}
				disabled={submitting}
				aria-label="짖기"
				title="짖기"
			>
				<BarkIcon size={16} />
			</button>
			<button
				type="submit"
				class="stamp-btn"
				disabled={!canSubmit}
				aria-label="찍기"
				title="찍기 · Enter (Shift+Enter 줄바꿈)"
			>
				<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
					<circle cx="7.2" cy="10.5" r="2.1" />
					<circle cx="10.8" cy="7.2" r="2.1" />
					<circle cx="15.2" cy="7.6" r="2.1" />
					<circle cx="18.2" cy="11.2" r="2.1" />
					<path d="M12.5 11.8c-2.9 0-5.4 2.5-5.4 5 0 1.6 1.2 2.7 2.8 2.7 1 0 1.8-.4 2.6-.4s1.6.4 2.6.4c1.6 0 2.8-1.1 2.8-2.7 0-2.5-2.5-5-5.4-5Z" />
				</svg>
			</button>
		</div>
	</div>
</form>

<style>
	.composer {
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 18px;
		padding: 0.75rem 0.9rem 0.65rem 1.05rem;
		box-shadow: var(--shadow-sm);
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		transition:
			border-color 0.16s ease,
			box-shadow 0.16s ease;
	}

	.composer:focus-within {
		border-color: var(--shiba-border);
		box-shadow: 0 0 0 3px rgba(217, 130, 54, 0.1);
	}

	textarea {
		width: 100%;
		border: none;
		padding: 0.22rem 0;
		font-size: 0.96rem;
		line-height: 1.5;
		resize: none;
		overflow-y: hidden;
		min-height: 1.95rem;
		max-height: 180px;
		background: transparent;
		color: var(--ink);
	}

	textarea::placeholder {
		color: var(--muted);
	}

	textarea:focus {
		outline: none;
	}

	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.counter {
		font-size: 0.72rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.counter.warn {
		color: #e11d48;
		font-weight: 600;
	}

	.error {
		font-size: 0.74rem;
		color: #e11d48;
	}

	.btn-group {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}

	button {
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		border: 1px solid transparent;
		border-radius: 999px;
		cursor: pointer;
		transition:
			background 0.14s ease,
			color 0.14s ease,
			border-color 0.14s ease;
	}

	.bark-btn {
		background: var(--surface-muted);
		color: var(--ink-soft);
	}

	.bark-btn:hover:not(:disabled) {
		background: var(--shiba-soft);
		color: var(--shiba);
	}

	.stamp-btn {
		background: var(--shiba);
		color: #ffffff;
	}

	.stamp-btn:hover:not(:disabled) {
		background: #c57229;
	}

	button:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}
</style>
