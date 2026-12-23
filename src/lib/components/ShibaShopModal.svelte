<script lang="ts">
	import { untrack } from 'svelte';
	import {
		CATEGORY_LABEL,
		COAT_PALETTES,
		GACHA_COST,
		GACHA_DUPLICATE_REFUND,
		GACHA_POOL,
		GACHA_RARITY_WEIGHTS,
		RARITY_LABEL,
		SHIBA_CATALOG,
		SHIBA_CATALOG_MAP,
		type ShibaCatalogItem
	} from '#lib/shibaCatalog.ts';
	import type { ShibaItemCategory, ShibaStyle } from '#lib/types.ts';
	import BoneIcon from './BoneIcon.svelte';
	import ShibaStand from './ShibaStand.svelte';

	interface Props {
		open: boolean;
		seed?: string;
		initialBalance?: number;
		initialStyle?: ShibaStyle | null;
		onClose: () => void;
		onUpdated: (payload: { balance: number; shibaStyle: ShibaStyle | null }) => void;
	}

	let {
		open,
		seed = 'shiba',
		initialBalance = 0,
		initialStyle = null,
		onClose,
		onUpdated
	}: Props = $props();

	let tab = $state<'gacha' | 'shop' | 'closet'>('gacha');
	let category = $state<'all' | ShibaItemCategory>('all');
	let resolvedSeed = $state('shiba');
	let balance = $state(0);
	let owned = $state<string[]>([]);
	let equipped = $state<ShibaStyle | null>(null);
	let loading = $state(false);
	let busy = $state(false);
	let errorMsg = $state('');

	let rolling = $state(false);
	let spinIndex = $state(0);
	let previewItem = $state<ShibaCatalogItem | null>(null);
	let lastRoll = $state<{
		item: ShibaCatalogItem;
		duplicate: boolean;
		refund: number;
	} | null>(null);

	const ownedSet = $derived(new Set(owned));
	const displayItems = $derived(
		SHIBA_CATALOG.filter(
			(item) =>
				(tab !== 'closet' || ownedSet.has(item.id)) &&
				(category === 'all' || item.category === category)
		).map((item) => ({
			item,
			has: ownedSet.has(item.id),
			active: equipped?.[item.category] === item.id
		}))
	);

	const previewStyle = $derived<ShibaStyle | null>(
		rolling
			? styleWithItem(equipped, GACHA_POOL[spinIndex % GACHA_POOL.length])
			: previewItem
				? styleWithItem(equipped, previewItem)
				: equipped
	);

	const slotSummary = $derived(
		(['body', 'coat', 'accessory', 'arm', 'leg', 'face'] as const).map((slot) => {
			const id = previewStyle?.[slot];
			const emptyLabel = slot === 'body' ? '네발' : slot === 'accessory' ? '없음' : '랜덤';
			return {
				slot,
				label: CATEGORY_LABEL[slot],
				name: id ? (SHIBA_CATALOG_MAP.get(id)?.name ?? emptyLabel) : emptyLabel
			};
		})
	);

	function styleWithItem(base: ShibaStyle | null, item: ShibaCatalogItem): ShibaStyle {
		return {
			...(base ?? {}),
			[item.category]: item.id
		};
	}

	function isEquipped(item: ShibaCatalogItem): boolean {
		return equipped?.[item.category] === item.id;
	}

	async function loadShopState() {
		loading = true;
		errorMsg = '';
		try {
			const res = await fetch('/api/shop');
			if (!res.ok) return;
			const data = (await res.json()) as {
				authorId?: string;
				balance: number;
				shibaStyle: ShibaStyle | null;
				owned: string[];
			};
			if (data.authorId) resolvedSeed = data.authorId;
			balance = data.balance;
			owned = data.owned;
			equipped = data.shibaStyle;
		} catch {
			errorMsg = '불러오기 실패';
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		if (open) {
			document.body.classList.add('shop-open');
			untrack(() => {
				resolvedSeed = seed || 'shiba';
				balance = initialBalance;
				equipped = initialStyle;
				previewItem = null;
				lastRoll = null;
				errorMsg = '';
				void loadShopState();
			});
			return () => {
				document.body.classList.remove('shop-open');
			};
		}
	});

	async function handleBuy(item: ShibaCatalogItem) {
		if (busy || item.price === null) return;
		busy = true;
		errorMsg = '';
		try {
			const res = await fetch('/api/shop/buy', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ itemId: item.id })
			});
			const data = (await res.json().catch(() => null)) as
				| { balance: number; owned: string[]; error?: string }
				| null;
			if (!res.ok || !data) {
				errorMsg = data?.error ?? '구매 실패';
				return;
			}
			balance = data.balance;
			owned = data.owned;
			onUpdated({ balance, shibaStyle: equipped });
		} finally {
			busy = false;
		}
	}

	async function handleEquip(item: ShibaCatalogItem | null, resetAll = false) {
		if (busy) return;
		busy = true;
		errorMsg = '';
		const next: ShibaStyle = resetAll
			? {}
			: {
					...(equipped ?? {}),
					...(item ? { [item.category]: isEquipped(item) ? null : item.id } : {})
				};
		try {
			const res = await fetch('/api/me/style', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(next)
			});
			const data = (await res.json().catch(() => null)) as
				| { shibaStyle: ShibaStyle | null; error?: string }
				| null;
			if (!res.ok || !data) {
				errorMsg = data?.error ?? '장착 실패';
				return;
			}
			equipped = data.shibaStyle;
			previewItem = null;
			onUpdated({ balance, shibaStyle: equipped });
		} finally {
			busy = false;
		}
	}

	async function handleGacha() {
		if (busy || rolling) return;
		if (balance < GACHA_COST) {
			errorMsg = '개껌이 부족해요.';
			return;
		}
		busy = true;
		rolling = true;
		lastRoll = null;
		previewItem = null;
		errorMsg = '';

		const timer = setInterval(() => {
			spinIndex = (spinIndex + 1 + Math.floor(Math.random() * 5)) % GACHA_POOL.length;
		}, 70);

		try {
			const [res] = await Promise.all([
				fetch('/api/shop/gacha', { method: 'POST' }),
				new Promise((resolve) => setTimeout(resolve, 680))
			]);
			const data = (await res.json().catch(() => null)) as
				| {
						item: ShibaCatalogItem;
						duplicate: boolean;
						refund: number;
						balance: number;
						owned: string[];
						error?: string;
				  }
				| null;
			if (!res.ok || !data) {
				errorMsg = data?.error ?? '뽑기 실패';
				return;
			}
			balance = data.balance;
			owned = data.owned;
			lastRoll = {
				item: data.item,
				duplicate: data.duplicate,
				refund: data.refund
			};
			previewItem = data.item;
			onUpdated({ balance, shibaStyle: equipped });
		} finally {
			clearInterval(timer);
			rolling = false;
			busy = false;
		}
	}
</script>

{#if open}
	<div
		class="backdrop"
		role="dialog"
		aria-modal="true"
		aria-label="시바 상점 및 꾸미기"
		tabindex="-1"
		onclick={(e) => {
			if (e.target === e.currentTarget) onClose();
		}}
		onkeydown={(e) => {
			if (e.key === 'Escape') onClose();
		}}
	>
		<div class="modal">
			<header class="modal-head">
				<div class="head-left">
					<strong>시바 상점</strong>
					<span class="balance-pill" title="사용 가능한 개껌">
						<BoneIcon size={14} />
						<span>{balance}</span>
					</span>
					<span class="owned-pill">보유 {owned.length} / {SHIBA_CATALOG.length}</span>
				</div>
				<button type="button" class="close-btn" onclick={onClose} aria-label="닫기">×</button>
			</header>

			<div class="modal-body">
				<section class="stage-col">
					<div class="preview-stage">
						{#if previewItem && !rolling}
							<span class="preview-tag">미리보기 · {previewItem.name}</span>
						{/if}
						<div class={['shiba-frame', { rolling }]}>
							<ShibaStand
								size={112}
								seed={resolvedSeed}
								motionSeed={resolvedSeed}
								style={previewStyle}
								talking
							/>
						</div>
					</div>

					<div class="slot-list">
						{#each slotSummary as slot (slot.slot)}
							<div class="slot-chip">
								<span class="slot-lbl">{slot.label}</span>
								<strong class="slot-val">{slot.name}</strong>
							</div>
						{/each}
					</div>

					<button
						type="button"
						class="reset-btn"
						disabled={busy || (!equipped && !previewItem)}
						onclick={() => {
							if (previewItem && !equipped) {
								previewItem = null;
							} else {
								void handleEquip(null, true);
							}
						}}
					>
						모두 해제
					</button>
				</section>

				<section class="panel-col">
					<div class="tabs">
						<button
							type="button"
							class={['tab', { active: tab === 'gacha' }]}
							onclick={() => {
								tab = 'gacha';
								previewItem = null;
							}}
						>
							뽑기
						</button>
						<button
							type="button"
							class={['tab', { active: tab === 'shop' }]}
							onclick={() => {
								tab = 'shop';
								previewItem = null;
							}}
						>
							상점
						</button>
						<button
							type="button"
							class={['tab', { active: tab === 'closet' }]}
							onclick={() => {
								tab = 'closet';
								previewItem = null;
							}}
						>
							내 옷장
						</button>
					</div>

					{#if errorMsg}
						<p class="error">{errorMsg}</p>
					{/if}

					{#if tab === 'gacha'}
						<div class="gacha-box">
							{#if lastRoll && !rolling}
								<div class={['reveal', `rarity-${lastRoll.item.rarity}`]}>
									<div class="reveal-shiba">
										<ShibaStand
											size={58}
											seed={resolvedSeed}
											motionSeed={resolvedSeed}
											paused
											style={styleWithItem(equipped, lastRoll.item)}
										/>
									</div>
									<div class="reveal-info">
										<span class={['badge', `rarity-${lastRoll.item.rarity}`]}>
											{RARITY_LABEL[lastRoll.item.rarity]} · {CATEGORY_LABEL[lastRoll.item.category]}
										</span>
										<strong class="reveal-name">{lastRoll.item.name}</strong>
										<span class="sub">
											{#if lastRoll.duplicate}
												중복 획득 · 개껌 +{lastRoll.refund} 환급
											{:else}
												새 아이템을 획득했어요!
											{/if}
										</span>
									</div>
									<button
										type="button"
										class="equip-btn"
										disabled={busy || isEquipped(lastRoll.item)}
										onclick={() => lastRoll && handleEquip(lastRoll.item)}
									>
										{isEquipped(lastRoll.item) ? '장착 중' : '바로 장착'}
									</button>
								</div>
							{:else}
								<div class="gacha-hint">
									<div class="odds-grid">
										<div class="odd-card">
											<span class="badge">일반</span>
											<strong>{GACHA_RARITY_WEIGHTS.common}%</strong>
										</div>
										<div class="odd-card rarity-rare">
											<span class="badge rarity-rare">희귀</span>
											<strong>{GACHA_RARITY_WEIGHTS.rare}%</strong>
										</div>
										<div class="odd-card rarity-legendary">
											<span class="badge rarity-legendary">전설</span>
											<strong>{GACHA_RARITY_WEIGHTS.legendary}%</strong>
										</div>
									</div>
									<p class="odds-sub">
										중복 시 개껌 +{GACHA_DUPLICATE_REFUND} 환급 · 전설 아이템은 뽑기 전용 (감자 몸은 상점에서만)
									</p>
								</div>
							{/if}

							<button
								type="button"
								class="gacha-btn"
								disabled={busy || rolling || loading || balance < GACHA_COST}
								onclick={handleGacha}
							>
								{#if rolling}
									돌리는 중…
								{:else}
									<BoneIcon size={16} />
									<span>랜덤 뽑기 ({GACHA_COST} 개껌)</span>
								{/if}
							</button>
						</div>
					{:else}
						<div class="cats">
							{#each ['all', 'body', 'coat', 'accessory', 'arm', 'leg', 'face'] as const as cat (cat)}
								<button
									type="button"
									class={['cat-btn', { active: category === cat }]}
									onclick={() => (category = cat)}
								>
									{cat === 'all' ? '전체' : CATEGORY_LABEL[cat]}
								</button>
							{/each}
						</div>

						<div class="item-grid">
							{#each displayItems as { item, has, active } (item.id)}
								<div
									class={[
										'item-card',
										{ active, previewing: previewItem?.id === item.id },
										`rarity-${item.rarity}`
									]}
								>
									<button
										type="button"
										class="item-preview-btn"
										onclick={() => (previewItem = previewItem?.id === item.id ? null : item)}
										title={`${item.name} 미리보기`}
									>
										{#if item.category === 'coat'}
											<span
												class="swatch"
												style="background: {COAT_PALETTES[item.code]?.fur ?? '#df9148'};"
											></span>
										{:else if item.category === 'face'}
											<div class="face-zoom">
												<ShibaStand
													size={58}
													seed={resolvedSeed}
													motionSeed={resolvedSeed}
													paused
													style={{ body: equipped?.body, face: item.id }}
												/>
											</div>
										{:else}
											<ShibaStand
												size={40}
												seed={resolvedSeed}
												motionSeed={resolvedSeed}
												paused
												style={{ body: equipped?.body, [item.category]: item.id }}
											/>
										{/if}
									</button>
									<span class={['badge', `rarity-${item.rarity}`]}>
										{RARITY_LABEL[item.rarity]}
									</span>
									<span class="item-name">{item.name}</span>

									{#if has}
										<button
											type="button"
											class={['card-btn', { equipped: active }]}
											disabled={busy}
											onclick={() => handleEquip(item)}
										>
											{active ? '해제' : '장착'}
										</button>
									{:else if item.price === null}
										<button
											type="button"
											class="card-btn ghost"
											onclick={() => {
												tab = 'gacha';
												previewItem = null;
											}}
										>
											뽑기 전용
										</button>
									{:else}
										<button
											type="button"
											class="card-btn buy"
											disabled={busy || balance < item.price}
											onclick={() => handleBuy(item)}
										>
											<BoneIcon size={12} />
											<span>{item.price}</span>
										</button>
									{/if}
								</div>
							{:else}
								<p class="empty">아직 보유한 아이템이 없어요.</p>
							{/each}
						</div>
					{/if}
				</section>
			</div>
		</div>
	</div>
{/if}

<style>
	/* Pause ONLY background thread stream behind the modal — keep modal's main preview Shiba alive! */
	:global(body.shop-open .workspace .stream .shiba-stand *) {
		animation-play-state: paused !important;
	}

	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 60;
		background: rgba(44, 38, 35, 0.44);
		display: grid;
		place-items: center;
		padding: 1.25rem;
	}

	.modal {
		width: min(860px, 100%);
		height: min(680px, 90vh);
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		background: var(--bg, #f8f6f2);
		border: 1.5px solid #2c2623;
		border-radius: 22px;
		padding: 1.15rem 1.35rem 1.3rem;
		box-shadow: 0 22px 54px rgba(44, 38, 35, 0.24);
		overflow: hidden;
	}

	.modal-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		flex-shrink: 0;
	}

	.head-left {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 1.08rem;
		flex-wrap: wrap;
	}

	.balance-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.22rem 0.68rem;
		border-radius: 999px;
		background: var(--shiba-soft);
		border: 1px solid var(--shiba-border);
		color: var(--shiba);
		font-size: 0.84rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	.owned-pill {
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.close-btn {
		width: 34px;
		height: 34px;
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--ink-soft);
		border-radius: 999px;
		font-size: 1.2rem;
		line-height: 1;
		cursor: pointer;
	}

	.close-btn:hover {
		color: var(--ink);
		border-color: var(--line-strong);
	}

	.modal-body {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 270px minmax(0, 1fr);
		gap: 1.2rem;
	}

	.stage-col {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		min-height: 0;
	}

	.preview-stage {
		position: relative;
		flex: 1;
		min-height: 220px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 18px;
		padding: 1.25rem 0.8rem 0.8rem;
	}

	.preview-tag {
		position: absolute;
		top: 0.7rem;
		left: 50%;
		transform: translateX(-50%);
		font-size: 0.74rem;
		font-weight: 700;
		color: var(--shiba);
		background: var(--shiba-soft);
		border: 1px solid var(--shiba-border);
		border-radius: 999px;
		padding: 0.16rem 0.65rem;
		max-width: 90%;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.shiba-frame {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		transition: transform 0.16s ease;
	}

	.shiba-frame.rolling {
		transform: scale(1.06);
	}

	.slot-list {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.4rem;
	}

	.slot-chip {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.3rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 10px;
		padding: 0.34rem 0.56rem;
		font-size: 0.72rem;
	}

	.slot-lbl {
		color: var(--muted);
		font-weight: 600;
		flex-shrink: 0;
	}

	.slot-val {
		color: var(--ink);
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.reset-btn {
		border: 1px solid var(--line);
		background: var(--surface-muted);
		color: var(--ink-soft);
		border-radius: 12px;
		padding: 0.48rem 0.75rem;
		font-size: 0.78rem;
		font-weight: 700;
		cursor: pointer;
	}

	.reset-btn:hover:not(:disabled) {
		border-color: var(--line-strong);
		color: var(--ink);
	}

	.reset-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.panel-col {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		min-height: 0;
	}

	.tabs {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.35rem;
		background: var(--surface-muted);
		padding: 0.25rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		flex-shrink: 0;
	}

	.tab {
		border: none;
		background: transparent;
		color: var(--ink-soft);
		border-radius: 999px;
		padding: 0.42rem 0;
		font-size: 0.86rem;
		font-weight: 700;
		cursor: pointer;
	}

	.tab.active {
		background: #2c2623;
		color: #fef3c7;
	}

	.error {
		margin: 0;
		font-size: 0.78rem;
		font-weight: 600;
		color: #c84b31;
		text-align: center;
	}

	.gacha-box {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 1rem;
	}

	.gacha-hint {
		background: var(--surface);
		border: 1px dashed var(--line-strong);
		border-radius: 18px;
		padding: 1.8rem 1.2rem;
		text-align: center;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.odds-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.65rem;
	}

	.odd-card {
		background: var(--surface-muted);
		border: 1px solid var(--line);
		border-radius: 14px;
		padding: 0.9rem 0.5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
		font-size: 1.15rem;
	}

	.odd-card.rarity-rare {
		background: #f3f7fa;
		border-color: #c3d5e2;
	}

	.odd-card.rarity-legendary {
		background: #fef8e7;
		border-color: #efd196;
	}

	.odds-sub {
		margin: 0;
		font-size: 0.78rem;
		color: var(--muted);
	}

	.reveal {
		display: flex;
		align-items: center;
		gap: 1rem;
		background: var(--surface);
		border: 1.5px solid var(--line-strong);
		border-radius: 18px;
		padding: 1rem 1.2rem;
	}

	.reveal.rarity-rare {
		border-color: #3b6e8c;
		background: #f3f7fa;
	}

	.reveal.rarity-legendary {
		border-color: #d98236;
		background: #fef8e7;
	}

	.reveal-shiba {
		flex-shrink: 0;
		display: grid;
		place-items: center;
	}

	.reveal-info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.24rem;
	}

	.reveal-name {
		font-size: 1.12rem;
	}

	.sub {
		font-size: 0.78rem;
		color: var(--muted);
	}

	.gacha-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		border: 1.5px solid #2c2623;
		background: var(--shiba);
		color: #ffffff;
		border-radius: 16px;
		padding: 0.92rem 1.2rem;
		font-size: 0.96rem;
		font-weight: 800;
		cursor: pointer;
		transition: transform 0.1s ease, opacity 0.14s ease;
	}

	.gacha-btn:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.gacha-btn:disabled {
		opacity: 0.42;
		cursor: not-allowed;
	}

	.equip-btn {
		border: 1px solid #2c2623;
		background: #2c2623;
		color: #fef3c7;
		border-radius: 999px;
		padding: 0.45rem 0.95rem;
		font-size: 0.8rem;
		font-weight: 700;
		cursor: pointer;
		flex-shrink: 0;
	}

	.equip-btn:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.cats {
		display: flex;
		gap: 0.36rem;
		flex-wrap: wrap;
		flex-shrink: 0;
	}

	.cat-btn {
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--ink-soft);
		border-radius: 999px;
		padding: 0.28rem 0.78rem;
		font-size: 0.78rem;
		font-weight: 600;
		cursor: pointer;
	}

	.cat-btn.active {
		border-color: var(--ink);
		background: var(--ink);
		color: #ffffff;
	}

	.item-grid {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
		align-content: start;
		gap: 0.6rem;
		padding-right: 4px;
	}

	.item-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.34rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 14px;
		padding: 0.65rem 0.5rem 0.58rem;
	}

	.item-card.active {
		border-color: #2c2623;
		box-shadow: 0 0 0 1px #2c2623;
	}

	.item-card.previewing {
		border-color: var(--shiba);
		background: var(--shiba-soft);
	}

	.item-card.rarity-legendary {
		background: #fffaf0;
	}

	.item-card.rarity-legendary.previewing {
		border-color: var(--shiba);
		background: #fef3c7;
	}

	.item-preview-btn {
		width: 100%;
		height: 62px;
		border: none;
		background: transparent;
		padding: 0;
		display: grid;
		place-items: center;
		overflow: hidden;
		cursor: pointer;
	}

	.swatch {
		width: 38px;
		height: 38px;
		border-radius: 999px;
		border: 1.5px solid rgba(44, 38, 35, 0.22);
	}

	.face-zoom {
		height: 58px;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		overflow: hidden;
		padding-top: 2px;
	}

	.badge {
		font-size: 0.66rem;
		font-weight: 800;
		padding: 0.1rem 0.44rem;
		border-radius: 999px;
		background: var(--surface-muted);
		color: var(--muted);
	}

	.badge.rarity-rare {
		background: #e6eff5;
		color: #2c536a;
	}

	.badge.rarity-legendary {
		background: #fef3c7;
		color: #9a5514;
	}

	.item-name {
		font-size: 0.78rem;
		font-weight: 700;
		color: var(--ink);
		text-align: center;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 100%;
	}

	.card-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.22rem;
		width: 100%;
		border: 1px solid var(--line);
		background: var(--surface-muted);
		color: var(--ink-soft);
		border-radius: 999px;
		padding: 0.28rem 0.4rem;
		font-size: 0.74rem;
		font-weight: 700;
		cursor: pointer;
	}

	.card-btn.buy {
		background: var(--shiba-soft);
		border-color: var(--shiba-border);
		color: var(--shiba);
	}

	.card-btn.equipped {
		background: #2c2623;
		border-color: #2c2623;
		color: #fef3c7;
	}

	.card-btn.ghost {
		background: transparent;
		border-style: dashed;
		color: var(--muted);
	}

	.card-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.empty {
		grid-column: 1 / -1;
		text-align: center;
		color: var(--muted);
		font-size: 0.85rem;
		padding: 2rem 0;
		margin: 0;
	}

	@media (max-width: 720px) {
		.modal {
			height: 92vh;
			padding: 0.95rem 0.95rem 1.05rem;
		}

		.modal-body {
			grid-template-columns: 1fr;
			grid-template-rows: auto minmax(0, 1fr);
			gap: 0.85rem;
		}

		.preview-stage {
			min-height: 160px;
			padding: 0.9rem 0.6rem 0.5rem;
		}

		.slot-list {
			display: none;
		}

		.item-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
