import { and, eq } from 'drizzle-orm';
import {
	GACHA_COST,
	GACHA_DUPLICATE_REFUND,
	GACHA_POOL,
	GACHA_RARITY_WEIGHTS,
	SHIBA_CATALOG,
	SHIBA_CATALOG_MAP,
	normalizeLegacyItemId,
	parseShibaStyle,
	serializeShibaStyle,
	type ShibaCatalogItem
} from '#lib/shibaCatalog.ts';
import type { ShibaItemRarity, ShibaStyle } from '#lib/types.ts';
import type { AppDatabase } from './db/index.ts';
import { authorItems, authors } from './db/schema.ts';

function cryptoRandInt(max: number): number {
	const arr = new Uint32Array(1);
	crypto.getRandomValues(arr);
	return arr[0] % max;
}

function pickWeightedGachaItem(): ShibaCatalogItem {
	const totalWeight =
		GACHA_RARITY_WEIGHTS.common + GACHA_RARITY_WEIGHTS.rare + GACHA_RARITY_WEIGHTS.legendary;
	const roll = cryptoRandInt(totalWeight);

	let rarity: ShibaItemRarity;
	if (roll < GACHA_RARITY_WEIGHTS.common) {
		rarity = 'common';
	} else if (roll < GACHA_RARITY_WEIGHTS.common + GACHA_RARITY_WEIGHTS.rare) {
		rarity = 'rare';
	} else {
		rarity = 'legendary';
	}

	const pool = GACHA_POOL.filter((item) => item.rarity === rarity);
	return pool[cryptoRandInt(pool.length)];
}

export async function getOwnedItemIds(db: AppDatabase, authorId: string): Promise<string[]> {
	const rows = await db
		.select({ itemId: authorItems.itemId })
		.from(authorItems)
		.where(eq(authorItems.authorId, authorId))
		.all();
	return Array.from(new Set(rows.map((r) => normalizeLegacyItemId(r.itemId))));
}

export async function grantStarterItems(
	d1: D1Database,
	authorId: string
): Promise<{ owned: string[]; shibaStyle: ShibaStyle }> {
	const categories = ['coat', 'accessory', 'arm', 'leg', 'face'] as const;
	const starterStyle: ShibaStyle = {};
	const pickedIds: string[] = [];
	const now = Date.now();

	for (const cat of categories) {
		const pool = SHIBA_CATALOG.filter((item) => item.category === cat && item.rarity === 'common');
		if (pool.length === 0) continue;
		const chosen = pool[cryptoRandInt(pool.length)];
		starterStyle[cat] = chosen.id;
		pickedIds.push(chosen.id);
	}

	const serialized = serializeShibaStyle(starterStyle);
	const stmts = [
		...pickedIds.map((itemId) =>
			d1
				.prepare(
					`INSERT OR IGNORE INTO author_items (author_id, item_id, source, created_at)
					 VALUES (?, ?, 'starter', ?)`
				)
				.bind(authorId, itemId, now)
		),
		d1
			.prepare(`UPDATE authors SET shiba_style = ?, updated_at = ? WHERE id = ? AND shiba_style IS NULL`)
			.bind(serialized, now, authorId)
	];

	await d1.batch(stmts);
	return { owned: pickedIds, shibaStyle: starterStyle };
}

export async function buyItem(
	db: AppDatabase,
	d1: D1Database,
	authorId: string,
	itemId: string
): Promise<{ item: ShibaCatalogItem; balance: number; spent: number; owned: string[] }> {
	const item = SHIBA_CATALOG_MAP.get(itemId);
	if (!item) throw new Error('ITEM_NOT_FOUND');
	if (item.price === null) throw new Error('GACHA_ONLY');

	const existing = await db
		.select({ itemId: authorItems.itemId })
		.from(authorItems)
		.where(and(eq(authorItems.authorId, authorId), eq(authorItems.itemId, itemId)))
		.get();
	if (existing) throw new Error('ALREADY_OWNED');

	const now = Date.now();
	const debit = await d1
		.prepare(
			`UPDATE authors
			 SET spent = spent + ?, updated_at = ?
			 WHERE id = ? AND (influence - spent) >= ?`
		)
		.bind(item.price, now, authorId, item.price)
		.run();

	if (!debit.meta || debit.meta.changes !== 1) {
		throw new Error('INSUFFICIENT_BALANCE');
	}

	const insert = await d1
		.prepare(
			`INSERT OR IGNORE INTO author_items (author_id, item_id, source, created_at)
			 VALUES (?, ?, 'buy', ?)`
		)
		.bind(authorId, item.id, now)
		.run();

	if (!insert.meta || insert.meta.changes !== 1) {
		// Rare concurrent duplicate buy — refund spent atomically
		await d1
			.prepare(`UPDATE authors SET spent = MAX(0, spent - ?) WHERE id = ?`)
			.bind(item.price, authorId)
			.run();
		throw new Error('ALREADY_OWNED');
	}

	const [updatedAuthor, owned] = await Promise.all([
		db
			.select({ influence: authors.influence, spent: authors.spent })
			.from(authors)
			.where(eq(authors.id, authorId))
			.get(),
		getOwnedItemIds(db, authorId)
	]);

	const spent = updatedAuthor?.spent ?? 0;
	const balance = Math.max(0, (updatedAuthor?.influence ?? 0) - spent);
	return { item, balance, spent, owned };
}

export async function rollGacha(
	db: AppDatabase,
	d1: D1Database,
	authorId: string
): Promise<{
	item: ShibaCatalogItem;
	duplicate: boolean;
	refund: number;
	balance: number;
	spent: number;
	owned: string[];
}> {
	const now = Date.now();
	const debit = await d1
		.prepare(
			`UPDATE authors
			 SET spent = spent + ?, updated_at = ?
			 WHERE id = ? AND (influence - spent) >= ?`
		)
		.bind(GACHA_COST, now, authorId, GACHA_COST)
		.run();

	if (!debit.meta || debit.meta.changes !== 1) {
		throw new Error('INSUFFICIENT_BALANCE');
	}

	const item = pickWeightedGachaItem();
	const insert = await d1
		.prepare(
			`INSERT OR IGNORE INTO author_items (author_id, item_id, source, created_at)
			 VALUES (?, ?, 'gacha', ?)`
		)
		.bind(authorId, item.id, now)
		.run();

	const duplicate = !insert.meta || insert.meta.changes !== 1;
	const refund = duplicate ? GACHA_DUPLICATE_REFUND : 0;

	if (duplicate && refund > 0) {
		await d1
			.prepare(`UPDATE authors SET spent = MAX(0, spent - ?) WHERE id = ?`)
			.bind(refund, authorId)
			.run();
	}

	const [updatedAuthor, owned] = await Promise.all([
		db
			.select({ influence: authors.influence, spent: authors.spent })
			.from(authors)
			.where(eq(authors.id, authorId))
			.get(),
		getOwnedItemIds(db, authorId)
	]);

	const spent = updatedAuthor?.spent ?? 0;
	const balance = Math.max(0, (updatedAuthor?.influence ?? 0) - spent);
	return { item, duplicate, refund, balance, spent, owned };
}

export async function equipStyle(
	db: AppDatabase,
	authorId: string,
	rawStyle: Partial<ShibaStyle>
): Promise<ShibaStyle | null> {
	const ownedSet = new Set(await getOwnedItemIds(db, authorId));
	const next: ShibaStyle = {};

	const checkSlot = (slot: keyof ShibaStyle, value: unknown) => {
		if (value === null || value === undefined || value === '') return;
		if (typeof value !== 'string') throw new Error('INVALID_ITEM');
		const normalized = normalizeLegacyItemId(value);
		const item = SHIBA_CATALOG_MAP.get(normalized);
		if (!item || item.category !== slot) throw new Error('INVALID_ITEM');
		if (!ownedSet.has(normalized)) throw new Error('ITEM_NOT_OWNED');
		next[slot] = normalized;
	};

	checkSlot('body', rawStyle.body);
	checkSlot('coat', rawStyle.coat);
	checkSlot('accessory', rawStyle.accessory);
	checkSlot('arm', rawStyle.arm);
	checkSlot('leg', rawStyle.leg);
	checkSlot('face', rawStyle.face);

	const serialized = serializeShibaStyle(next);
	await db
		.update(authors)
		.set({ shibaStyle: serialized, updatedAt: Date.now() })
		.where(eq(authors.id, authorId));

	return parseShibaStyle(serialized);
}
