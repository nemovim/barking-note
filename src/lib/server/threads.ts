import { and, asc, desc, eq, gt, gte, inArray, lt, ne, sql, type SQL } from 'drizzle-orm';
import {
	DEFAULT_GRAPH_DEPTH,
	MAX_CONTENT_LENGTH,
	MAX_GRAPH_NODES,
	MAX_VISIBLE_CHILDREN,
	ROOT_THREAD_CONTENT,
	ROOT_THREAD_ID
} from '#lib/constants.ts';
import { makePreview } from '#lib/nemomark.ts';
import { parseShibaStyle } from '#lib/shibaCatalog.ts';
import type {
	GraphEdge,
	GraphNode,
	GraphResponse,
	RandomMode,
	ShibaStyle,
	ThreadBreadcrumb,
	ThreadDTO,
	ThreadViewResponse
} from '#lib/types.ts';
import type { AppDatabase } from './db/index.ts';
import { authors, threads, type ThreadRow } from './db/schema.ts';

interface AuthorSummary {
	nickname: string;
	shibaStyle: ShibaStyle | null;
}

function toDTO(row: ThreadRow, authorMap: Map<string, AuthorSummary>): ThreadDTO {
	const info = row.authorId ? authorMap.get(row.authorId) : undefined;
	return {
		id: row.id,
		parentId: row.parentId,
		authorId: row.authorId,
		authorNickname: info?.nickname ?? null,
		authorStyle: info?.shibaStyle ?? null,
		content: row.content,
		depth: row.depth,
		childCount: row.childCount,
		subtreeCount: row.subtreeCount,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt
	};
}

function generateThreadId(): string {
	const bytes = new Uint8Array(8);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const D1_IN_CHUNK_SIZE = 80;

function chunkArray<T>(items: T[], size = D1_IN_CHUNK_SIZE): T[][] {
	if (items.length === 0) return [];
	const chunks: T[][] = [];
	for (let i = 0; i < items.length; i += size) {
		chunks.push(items.slice(i, i + size));
	}
	return chunks;
}

async function loadAuthorNicknames(
	db: AppDatabase,
	rows: Array<ThreadRow | undefined>
): Promise<Map<string, AuthorSummary>> {
	const ids = Array.from(
		new Set(
			rows
				.map((r) => r?.authorId)
				.filter((id): id is string => typeof id === 'string' && id.length > 0)
		)
	);
	const map = new Map<string, AuthorSummary>();
	if (ids.length === 0) return map;

	for (const chunk of chunkArray(ids)) {
		const authorRows = await db
			.select({ id: authors.id, nickname: authors.nickname, shibaStyle: authors.shibaStyle })
			.from(authors)
			.where(inArray(authors.id, chunk))
			.all();

		for (const a of authorRows) {
			map.set(a.id, {
				nickname: a.nickname,
				shibaStyle: parseShibaStyle(a.shibaStyle)
			});
		}
	}
	return map;
}

async function loadSampledChildren(
	db: AppDatabase,
	parentId: string,
	childCount: number,
	limit = MAX_VISIBLE_CHILDREN
): Promise<ThreadRow[]> {
	if (childCount <= limit) {
		return await db
			.select()
			.from(threads)
			.where(eq(threads.parentId, parentId))
			.orderBy(asc(threads.createdAt))
			.limit(limit)
			.all();
	}

	const POPULAR_SLOTS = 3;
	const LATEST_SLOTS = 2;
	const r = Math.random();

	const [popularRows, latestRows, upperRandomRows] = await Promise.all([
		db
			.select()
			.from(threads)
			.where(eq(threads.parentId, parentId))
			.orderBy(desc(threads.subtreeCount))
			.limit(POPULAR_SLOTS)
			.all(),
		db
			.select()
			.from(threads)
			.where(eq(threads.parentId, parentId))
			.orderBy(desc(threads.createdAt))
			.limit(LATEST_SLOTS)
			.all(),
		db
			.select()
			.from(threads)
			.where(and(eq(threads.parentId, parentId), gte(threads.rand, r)))
			.orderBy(asc(threads.rand))
			.limit(limit)
			.all()
	]);

	let randomRows = upperRandomRows;
	if (upperRandomRows.length < limit) {
		const lowerRandomRows = await db
			.select()
			.from(threads)
			.where(and(eq(threads.parentId, parentId), lt(threads.rand, r)))
			.orderBy(asc(threads.rand))
			.limit(limit - upperRandomRows.length)
			.all();
		randomRows = [...upperRandomRows, ...lowerRandomRows];
	}

	// Deduplicate: popular (3) + latest (2) + fill remaining slots from random (7+)
	const picked = new Map<string, ThreadRow>();
	for (const row of [...popularRows, ...latestRows, ...randomRows]) {
		if (picked.size >= limit) break;
		if (!picked.has(row.id)) picked.set(row.id, row);
	}

	const result = Array.from(picked.values());
	// Fisher-Yates shuffle so popular, latest, and random voices mix naturally
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[result[i], result[j]] = [result[j], result[i]];
	}
	return result;
}

export async function ensureRootThread(db: AppDatabase): Promise<ThreadRow> {
	const existing = await db
		.select()
		.from(threads)
		.where(eq(threads.id, ROOT_THREAD_ID))
		.get();

	if (existing) return existing;

	const now = Date.now();
	await db
		.insert(threads)
		.values({
			id: ROOT_THREAD_ID,
			parentId: null,
			authorId: null,
			content: ROOT_THREAD_CONTENT,
			depth: 0,
			childCount: 0,
			subtreeCount: 0,
			rand: 0.5,
			createdAt: now,
			updatedAt: now
		})
		.onConflictDoNothing();

	const created = await db
		.select()
		.from(threads)
		.where(eq(threads.id, ROOT_THREAD_ID))
		.get();

	if (!created) {
		throw new Error('Failed to initialize root thread.');
	}
	return created;
}

export async function getThreadView(
	db: AppDatabase,
	id: string
): Promise<ThreadViewResponse | null> {
	let mainRow = await db.select().from(threads).where(eq(threads.id, id)).get();

	if (!mainRow && id === ROOT_THREAD_ID) {
		mainRow = await ensureRootThread(db);
	}

	if (!mainRow) return null;

	const [parentRow, childRows] = await Promise.all([
		mainRow.parentId
			? db.select().from(threads).where(eq(threads.id, mainRow.parentId)).get()
			: Promise.resolve(undefined),
		loadSampledChildren(db, mainRow.id, mainRow.childCount, MAX_VISIBLE_CHILDREN)
	]);

	// Walk up to 6 ancestor hops for breadcrumb navigation (and capture grandparent)
	const ancestors: ThreadBreadcrumb[] = [];
	let grandparentRow: ThreadRow | undefined;
	let currentParent = parentRow;
	let hops = 0;
	while (currentParent && hops < 6) {
		if (hops === 1) grandparentRow = currentParent;
		ancestors.unshift({
			id: currentParent.id,
			preview: makePreview(currentParent.content, 20),
			depth: currentParent.depth
		});
		if (!currentParent.parentId) break;
		currentParent = await db
			.select()
			.from(threads)
			.where(eq(threads.id, currentParent.parentId))
			.get();
		hops += 1;
	}

	const authorMap = await loadAuthorNicknames(db, [mainRow, parentRow, grandparentRow, ...childRows]);

	const lastChild = childRows.at(-1);
	const version =
		mainRow.childCount > MAX_VISIBLE_CHILDREN
			? `${mainRow.updatedAt}:${mainRow.childCount}:${mainRow.subtreeCount}`
			: `${mainRow.updatedAt}:${mainRow.childCount}:${mainRow.subtreeCount}:${childRows.length}:${lastChild?.id ?? ''}`;

	return {
		main: toDTO(mainRow, authorMap),
		parent: parentRow ? toDTO(parentRow, authorMap) : null,
		grandparent: grandparentRow ? toDTO(grandparentRow, authorMap) : null,
		children: childRows.map((r) => toDTO(r, authorMap)),
		ancestors,
		version
	};
}

export async function createThread(
	db: AppDatabase,
	d1: D1Database,
	input: {
		parentId: string;
		content: string;
		authorId: string;
		authorNickname: string;
		authorStyle?: ShibaStyle | null;
	}
): Promise<ThreadDTO> {
	const parentId = input.parentId.trim() || ROOT_THREAD_ID;
	const content = input.content.trim();

	if (!content) {
		throw new Error('CONTENT_EMPTY');
	}
	if (content.length > MAX_CONTENT_LENGTH) {
		throw new Error('CONTENT_TOO_LONG');
	}

	let parentRow = await db.select().from(threads).where(eq(threads.id, parentId)).get();
	if (!parentRow && parentId === ROOT_THREAD_ID) {
		parentRow = await ensureRootThread(db);
	}
	if (!parentRow) {
		throw new Error('PARENT_NOT_FOUND');
	}

	// Fetch ancestor chain in a single recursive CTE query for subtree + influence updates
	const ancRes = await d1
		.prepare(
			`WITH RECURSIVE anc(id, parent_id, author_id, lvl) AS (
				SELECT id, parent_id, author_id, 0 FROM threads WHERE id = ?
				UNION ALL
				SELECT t.id, t.parent_id, t.author_id, anc.lvl + 1
				FROM threads t JOIN anc ON t.id = anc.parent_id
				WHERE anc.lvl < 128
			)
			SELECT id, author_id FROM anc`
		)
		.bind(parentRow.id)
		.all<{ id: string; author_id: string | null }>();

	const ancestorRows = ancRes.results ?? [];
	const ancestorIds = ancestorRows.map((r) => r.id);
	const influencedAuthorIds = Array.from(
		new Set(
			ancestorRows
				.map((r) => r.author_id)
				.filter((aid): aid is string => Boolean(aid) && aid !== input.authorId)
		)
	);

	const now = Date.now();
	const id = generateThreadId();
	const newRow: ThreadRow = {
		id,
		parentId: parentRow.id,
		authorId: input.authorId,
		content,
		depth: parentRow.depth + 1,
		childCount: 0,
		subtreeCount: 0,
		rand: Math.random(),
		createdAt: now,
		updatedAt: now
	};

	const statements = [
		db.insert(threads).values(newRow),
		db
			.update(threads)
			.set({
				childCount: sql`${threads.childCount} + 1`,
				updatedAt: now
			})
			.where(eq(threads.id, parentRow.id)),
		db
			.update(authors)
			.set({
				noteCount: sql`${authors.noteCount} + 1`,
				updatedAt: now
			})
			.where(eq(authors.id, input.authorId))
	];

	for (const chunk of chunkArray(ancestorIds)) {
		statements.push(
			db
				.update(threads)
				.set({ subtreeCount: sql`${threads.subtreeCount} + 1` })
				.where(inArray(threads.id, chunk))
		);
	}

	for (const chunk of chunkArray(influencedAuthorIds)) {
		statements.push(
			db
				.update(authors)
				.set({
					influence: sql`${authors.influence} + 1`,
					updatedAt: now
				})
				.where(inArray(authors.id, chunk))
		);
	}

	// Execute all updates atomically in one D1 batch
	await db.batch(statements as [typeof statements[0], ...typeof statements]);

	const authorMap = new Map<string, AuthorSummary>([
		[input.authorId, { nickname: input.authorNickname, shibaStyle: input.authorStyle ?? null }]
	]);
	return toDTO(newRow, authorMap);
}

export async function getRandomThread(
	db: AppDatabase,
	mode: RandomMode = 'any',
	excludeId?: string
): Promise<ThreadDTO> {
	const r = Math.random();
	const excludeCond = excludeId ? ne(threads.id, excludeId) : undefined;

	const pickWithRand = async (baseCondition?: SQL) => {
		const withR = and(baseCondition, excludeCond, gte(threads.rand, r));
		let row = await db.select().from(threads).where(withR).orderBy(asc(threads.rand)).limit(1).get();
		if (row) return row;

		const wrapped = and(baseCondition, excludeCond);
		row = await db.select().from(threads).where(wrapped).orderBy(asc(threads.rand)).limit(1).get();
		return row ?? null;
	};

	let picked: ThreadRow | null = null;

	if (mode === 'active') {
		// Living branch: has parent context above AND barking replies below
		picked = await pickWithRand(and(gte(threads.depth, 1), gt(threads.childCount, 0)));
		if (!picked) {
			picked = await pickWithRand(gt(threads.childCount, 0));
		}
	} else if (mode === 'leaf') {
		picked = await pickWithRand(eq(threads.childCount, 0));
	} else if (mode === 'deep') {
		const deepest = await db
			.select({ depth: threads.depth })
			.from(threads)
			.orderBy(desc(threads.depth))
			.limit(1)
			.get();
		const minDepth = deepest && deepest.depth > 0 ? Math.max(1, Math.ceil(deepest.depth * 0.5)) : 0;
		picked = await pickWithRand(gte(threads.depth, minDepth));
	}

	if (!picked) {
		picked = await pickWithRand();
	}

	if (!picked) {
		picked = await ensureRootThread(db);
	}

	const authorMap = await loadAuthorNicknames(db, [picked]);
	return toDTO(picked, authorMap);
}

export async function getLocalGraph(
	db: AppDatabase,
	centerId: string,
	rawDepth = DEFAULT_GRAPH_DEPTH,
	rawLimit = MAX_GRAPH_NODES
): Promise<GraphResponse | null> {
	const depth = Math.max(1, Math.min(12, Math.floor(rawDepth)));
	const limit = Math.max(20, Math.min(MAX_GRAPH_NODES, Math.floor(rawLimit)));

	let centerRow = await db.select().from(threads).where(eq(threads.id, centerId)).get();
	if (!centerRow && centerId === ROOT_THREAD_ID) {
		centerRow = await ensureRootThread(db);
	}
	if (!centerRow) return null;

	const nodeMap = new Map<string, GraphNode>();
	const edgeSet = new Set<string>();
	const edges: GraphEdge[] = [];
	let truncated = false;

	const addNode = (row: ThreadRow, role: GraphNode['role']) => {
		if (nodeMap.has(row.id)) return true;
		if (nodeMap.size >= limit) {
			truncated = true;
			return false;
		}
		nodeMap.set(row.id, {
			id: row.id,
			parentId: row.parentId,
			preview: makePreview(row.content, 28),
			depth: row.depth,
			childCount: row.childCount,
			subtreeCount: row.subtreeCount,
			role
		});
		return true;
	};

	const addEdge = (source: string, target: string) => {
		const key = `${source}->${target}`;
		if (edgeSet.has(key)) return;
		edgeSet.add(key);
		edges.push({ source, target });
	};

	addNode(centerRow, 'center');

	// Walk upward up to `depth` hops and remember ancestors
	const ancestors: ThreadRow[] = [];
	let ancestorCursor = centerRow;
	for (let i = 0; i < depth && ancestorCursor.parentId; i++) {
		const parent = await db
			.select()
			.from(threads)
			.where(eq(threads.id, ancestorCursor.parentId))
			.get();
		if (!parent) break;
		ancestors.push(parent);
		if (addNode(parent, 'ancestor')) {
			addEdge(parent.id, ancestorCursor.id);
		}
		ancestorCursor = parent;
	}

	// Expand outward from center AND nearby ancestors (siblings/cousins) via batched BFS
	const seedFrontier = new Set<string>([centerRow.id]);
	for (const anc of ancestors.slice(0, 3)) {
		seedFrontier.add(anc.id);
	}

	let frontier = Array.from(seedFrontier);
	for (let hop = 0; hop < depth && frontier.length > 0 && nodeMap.size < limit; hop++) {
		const nextFrontier: string[] = [];
		for (const chunk of chunkArray(frontier)) {
			const remaining = limit - nodeMap.size;
			if (remaining <= 0) {
				truncated = true;
				break;
			}
			const rows = await db
				.select()
				.from(threads)
				.where(inArray(threads.parentId, chunk))
				.orderBy(asc(threads.createdAt))
				.limit(remaining + 1)
				.all();

			if (rows.length > remaining) {
				truncated = true;
			}

			for (const row of rows.slice(0, remaining)) {
				const existed = nodeMap.has(row.id);
				if (addNode(row, 'descendant')) {
					if (row.parentId && nodeMap.has(row.parentId)) {
						addEdge(row.parentId, row.id);
					}
					if (!existed && row.childCount > 0) {
						nextFrontier.push(row.id);
					}
				}
			}
		}
		frontier = nextFrontier;
	}

	return {
		centerId: centerRow.id,
		depth,
		nodes: Array.from(nodeMap.values()),
		edges,
		truncated
	};
}
