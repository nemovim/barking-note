<script lang="ts">
	import { untrack } from 'svelte';
	import { MAX_NICKNAME_LENGTH } from '#lib/constants.ts';
	import type { RankedAuthorDTO, ShibaStyle } from '#lib/types.ts';
	import BoneIcon from './BoneIcon.svelte';
	import ShibaShopModal from './ShibaShopModal.svelte';

	interface Props {
		initialMe?: RankedAuthorDTO | null;
		initialLeaderboard?: RankedAuthorDTO[] | null;
		refreshKey?: number;
		onNicknameChanged?: () => void;
		onStyleChanged?: () => void;
		onOpenShop?: () => void;
	}

	let {
		initialMe = null,
		initialLeaderboard = null,
		refreshKey = 0,
		onNicknameChanged,
		onStyleChanged,
		onOpenShop
	}: Props = $props();

	let shopOpen = $state(false);

	let meOverride = $state<RankedAuthorDTO | null>(null);
	let boardOverride = $state<RankedAuthorDTO[] | null>(null);
	let loading = $state(false);

	const me = $derived(meOverride ?? initialMe);
	const leaderboard = $derived(boardOverride ?? initialLeaderboard ?? []);

	let draftName = $state('');
	let editing = $state(false);
	let saving = $state(false);
	let savedFlash = $state(false);
	let errorMsg = $state('');

	async function loadRank() {
		loading = true;
		try {
			const [rankRes, meRes] = await Promise.all([
				fetch('/api/rank'),
				me ? Promise.resolve(null) : fetch('/api/me')
			]);
			if (rankRes.ok) {
				const payload = (await rankRes.json()) as {
					leaderboard: RankedAuthorDTO[];
					me: RankedAuthorDTO | null;
				};
				boardOverride = payload.leaderboard;
				if (payload.me) meOverride = payload.me;
			}
			if (meRes?.ok) {
				const payload = (await meRes.json()) as { author: RankedAuthorDTO };
				meOverride = payload.author;
			}
		} catch {
			// Ignore transient fetch errors
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		const key = refreshKey;
		const needsInitial = initialMe === null && initialLeaderboard === null;
		if (needsInitial || key > 0) {
			untrack(() => {
				void loadRank();
			});
		}
	});

	function startEdit() {
		if (!me) return;
		draftName = me.nickname;
		errorMsg = '';
		editing = true;
	}

	async function saveNickname() {
		const trimmed = draftName.trim();
		if (!trimmed || saving) return;
		saving = true;
		errorMsg = '';

		try {
			const res = await fetch('/api/me', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ nickname: trimmed })
			});
			const payload = (await res.json().catch(() => null)) as
				| { author?: RankedAuthorDTO; error?: string }
				| null;
			if (!res.ok || !payload?.author) {
				errorMsg = payload?.error ?? '!';
				return;
			}
			meOverride = payload.author;
			boardOverride = leaderboard.map((row) =>
				row.id === payload.author!.id ? payload.author! : row
			);
			editing = false;
			savedFlash = true;
			setTimeout(() => (savedFlash = false), 1400);
			onNicknameChanged?.();
		} catch {
			errorMsg = '!';
		} finally {
			saving = false;
		}
	}

	function rankColor(rank: number): string {
		if (rank === 1) return '#faefe3';
		return 'transparent';
	}
</script>

<div class="rank-panel" aria-label="영향력 랭킹">
	{#if me}
		<section class="my-note" aria-label="내 영향력">
			<div class="my-top">
				<span class="rank-pill">#{me.rank}</span>

				{#if editing}
					<form
						class="name-form"
						onsubmit={(e) => {
							e.preventDefault();
							saveNickname();
						}}
					>
						<input
							type="text"
							bind:value={draftName}
							maxlength={MAX_NICKNAME_LENGTH}
							disabled={saving}
							aria-label="닉네임"
						/>
						<button type="submit" class="mini-btn" disabled={!draftName.trim() || saving} aria-label="저장">
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
								<path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						</button>
						<button type="button" class="mini-btn ghost" onclick={() => (editing = false)} aria-label="취소">
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
								<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
							</svg>
						</button>
					</form>
				{:else}
					<div class="name-row">
						<strong class="my-nick">{me.nickname}</strong>
						<button type="button" class="edit-btn" onclick={startEdit} aria-label="닉네임 변경" title="닉네임 변경">
							<svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
								<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						</button>
						{#if savedFlash}
							<span class="saved-dot" aria-hidden="true">✓</span>
						{/if}
					</div>
				{/if}
			</div>

			{#if errorMsg}
				<p class="err">{errorMsg}</p>
			{/if}

			<div class="stats">
				<div class="stat" title="누적 개껌 (랭킹 기준)">
					<span class="num">{me.influence}</span>
					<span class="lbl">누적</span>
				</div>
				<div class="stat" title="남은 개껌 (상점/뽑기용)">
					<span class="num bone"><BoneIcon size={13} /> {me.balance}</span>
					<span class="lbl">개껌</span>
				</div>
				<div class="stat">
					<span class="num">{me.noteCount}</span>
					<span class="lbl">흔적</span>
				</div>
				<button
					type="button"
					class="shop-btn"
					onclick={() => (onOpenShop ? onOpenShop() : (shopOpen = true))}
				>
					꾸미기
				</button>
			</div>
		</section>
	{/if}

	<div class="board">
		{#if loading && leaderboard.length === 0}
			<div class="empty">…</div>
		{:else if leaderboard.length === 0}
			<div class="empty">…</div>
		{:else}
			{#each leaderboard as entry (entry.id)}
				<div
					class={['row', { mine: me && entry.id === me.id }]}
					style="--row-bg: {rankColor(entry.rank)};"
				>
					<span class="pos">#{entry.rank}</span>
					<span class="nick">{entry.nickname}</span>
					<span class="score"><BoneIcon size={11} /> {entry.influence}</span>
				</div>
			{/each}
		{/if}
	</div>
</div>

{#if me && !onOpenShop}
	<ShibaShopModal
		open={shopOpen}
		seed={me.id}
		initialBalance={me.balance}
		initialStyle={me.shibaStyle}
		onClose={() => (shopOpen = false)}
		onUpdated={({ balance, shibaStyle }: { balance: number; shibaStyle: ShibaStyle | null }) => {
			if (me) {
				meOverride = {
					...me,
					balance,
					spent: Math.max(0, me.influence - balance),
					shibaStyle
				};
			}
			onStyleChanged?.();
		}}
	/>
{/if}

<style>
	.rank-panel {
		height: 100%;
		min-height: 260px;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 18px;
		box-shadow: var(--shadow-sm);
		padding: 0.85rem;
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
		overflow: hidden;
	}

	.my-note {
		background: var(--shiba-soft);
		border: 1px solid var(--shiba-border);
		border-radius: 14px;
		padding: 0.8rem 0.9rem 0.7rem;
		flex-shrink: 0;
	}

	.my-top {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		flex-wrap: wrap;
	}

	.rank-pill {
		font-weight: 800;
		font-size: 0.78rem;
		padding: 0.16rem 0.52rem;
		border-radius: 999px;
		background: var(--shiba);
		color: #ffffff;
		font-variant-numeric: tabular-nums;
	}

	.name-row {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		min-width: 0;
		flex: 1;
	}

	.my-nick {
		font-size: 0.88rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.edit-btn {
		width: 24px;
		height: 24px;
		display: grid;
		place-items: center;
		flex-shrink: 0;
		border: none;
		background: rgba(255, 255, 255, 0.5);
		border-radius: 999px;
		color: #57534e;
		cursor: pointer;
	}

	.edit-btn:hover {
		background: rgba(255, 255, 255, 0.9);
		color: var(--ink);
	}

	.saved-dot {
		font-size: 0.8rem;
		font-weight: 700;
		color: #16a34a;
	}

	.name-form {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		flex: 1;
		min-width: 150px;
	}

	.name-form input {
		flex: 1;
		min-width: 0;
		border: 1px solid rgba(41, 37, 36, 0.25);
		border-radius: 5px;
		background: rgba(255, 255, 255, 0.85);
		padding: 0.24rem 0.45rem;
		font-size: 0.82rem;
	}

	.name-form input:focus {
		outline: none;
		border-color: var(--ink);
	}

	.mini-btn {
		width: 24px;
		height: 24px;
		display: grid;
		place-items: center;
		flex-shrink: 0;
		border: none;
		border-radius: 999px;
		background: #292524;
		color: #fef08a;
		cursor: pointer;
	}

	.mini-btn.ghost {
		background: rgba(255, 255, 255, 0.65);
		color: #44403c;
	}

	.err {
		margin: 0.35rem 0 0;
		font-size: 0.72rem;
		color: #dc2626;
	}

	.stats {
		display: flex;
		align-items: center;
		gap: 0.72rem;
		flex-wrap: wrap;
		margin-top: 0.6rem;
		padding-top: 0.5rem;
		border-top: 1px dashed rgba(41, 37, 36, 0.16);
	}

	.stat {
		display: flex;
		align-items: baseline;
		gap: 0.24rem;
	}

	.num {
		font-size: 1rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	.num.bone {
		display: inline-flex;
		align-items: center;
		gap: 0.18rem;
		color: var(--shiba);
	}

	.shop-btn {
		margin-left: auto;
		border: 1.5px solid #2c2623;
		background: #2c2623;
		color: #fef3c7;
		border-radius: 999px;
		padding: 0.22rem 0.68rem;
		font-size: 0.72rem;
		font-weight: 700;
		cursor: pointer;
	}

	.shop-btn:hover {
		opacity: 0.88;
	}

	.lbl {
		font-size: 0.72rem;
		color: rgba(41, 37, 36, 0.58);
	}

	.board {
		flex: 1;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 0.38rem;
		padding-right: 2px;
	}

	.row {
		display: grid;
		grid-template-columns: 32px minmax(0, 1fr) 52px;
		align-items: center;
		gap: 0.35rem;
		padding: 0.48rem 0.65rem;
		background: var(--row-bg);
		border-radius: 10px;
		font-size: 0.83rem;
	}

	.row.mine {
		background: var(--surface-muted);
		outline: 1px solid var(--line-strong);
		outline-offset: -1px;
	}

	.pos {
		font-weight: 700;
		font-size: 0.74rem;
		color: #57534e;
		font-variant-numeric: tabular-nums;
	}

	.nick {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.score {
		display: inline-flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.2rem;
		font-weight: 700;
		font-size: 0.78rem;
		font-variant-numeric: tabular-nums;
	}

	.empty {
		text-align: center;
		color: var(--muted);
		padding: 1.5rem 0;
		font-size: 0.88rem;
	}
</style>
