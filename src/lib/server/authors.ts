import type { Cookies } from '@sveltejs/kit';
import { and, count, desc, eq, gt, or } from 'drizzle-orm';
import { MAX_NICKNAME_LENGTH } from '#lib/constants.ts';
import { parseShibaStyle } from '#lib/shibaCatalog.ts';
import type { AuthorDTO, RankedAuthorDTO } from '#lib/types.ts';
import type { AppDatabase } from './db/index.ts';
import { authors, type AuthorRow } from './db/schema.ts';
import { grantStarterItems } from './shop.ts';

export const AUTHOR_COOKIE_NAME = 'bn_token';

const ADJECTIVES = [
	'졸린',
	'신난',
	'배고픈',
	'느긋한',
	'멍때리는',
	'산책하는',
	'식빵굽는',
	'꼬리흔드는',
	'호기심많은',
	'까불거리는',
	'배부른',
	'당당한',
	'조용한',
	'수줍은',
	'새벽의',
	'하품하는',
	'잠꼬대하는',
	'두근거리는',
	'심심한',
	'엉뚱한',
	'귀찮은',
	'용감한',
	'소심한',
	'해맑은',
	'뾰로통한',
	'발랄한',
	'따끈한',
	'폭신한',
	'말랑한',
	'쫄깃한',
	'꾸벅이는',
	'들뜬',
	'시무룩한',
	'뿌듯한',
	'야행성',
	'수다쟁이',
	'허당',
	'게으른',
	'부지런한',
	'낙천적인',
	'씩씩한',
	'장난꾸러기',
	'삐진',
	'반짝이는',
	'몽롱한',
	'출출한',
	'나른한',
	'기웃거리는',
	'뒤뚱거리는',
	'뒹굴거리는',
	'킁킁대는',
	'투덜대는',
	'설레는',
	'눈치보는',
	'간식찾는',
	'낮잠자는',
	'우다다하는',
	'고집센',
	'엉성한',
	'덤벙대는',
	'포근한',
	'시크한',
	'도도한',
	'명랑한'
];

const NOUNS = [
	'시바',
	'멍멍이',
	'댕댕이',
	'인절미',
	'황구',
	'백구',
	'누렁이',
	'강아지',
	'웰시코기',
	'푸들',
	'말티즈',
	'비숑',
	'진돗개',
	'삽살개',
	'포메',
	'허스키',
	'사모예드',
	'닥스훈트',
	'비글',
	'치와와',
	'슈나우저',
	'불독',
	'리트리버',
	'발바리',
	'똥강아지',
	'아기시바',
	'흰둥이',
	'까망이',
	'점박이',
	'바둑이',
	'복실이',
	'뭉치'
];

function toAuthorDTO(row: AuthorRow): AuthorDTO {
	const spent = row.spent ?? 0;
	return {
		id: row.id,
		nickname: row.nickname,
		influence: row.influence,
		spent,
		balance: Math.max(0, row.influence - spent),
		shibaStyle: parseShibaStyle(row.shibaStyle),
		noteCount: row.noteCount
	};
}

function randomHex(byteLength: number): string {
	const bytes = new Uint8Array(byteLength);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
	const data = new TextEncoder().encode(input);
	const digest = await crypto.subtle.digest('SHA-256', data);
	return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateNickname(): string {
	const arr = new Uint32Array(3);
	crypto.getRandomValues(arr);
	const adj = ADJECTIVES[arr[0] % ADJECTIVES.length];
	const noun = NOUNS[arr[1] % NOUNS.length];
	const tag = String(arr[2] % 1000000).padStart(6, '0');
	return `${adj}${noun}#${tag}`;
}

function setTokenCookie(cookies: Cookies, token: string, isHttps: boolean) {
	cookies.set(AUTHOR_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isHttps,
		maxAge: 60 * 60 * 24 * 365
	});
}

export async function getAuthorByCookies(
	db: AppDatabase,
	cookies: Cookies
): Promise<AuthorDTO | null> {
	const token = cookies.get(AUTHOR_COOKIE_NAME);
	if (!token) return null;

	const tokenHash = await sha256Hex(token);
	const row = await db.select().from(authors).where(eq(authors.tokenHash, tokenHash)).get();
	return row ? toAuthorDTO(row) : null;
}

export async function getOrCreateAuthor(
	db: AppDatabase,
	cookies: Cookies,
	isHttps: boolean,
	d1?: D1Database
): Promise<AuthorDTO> {
	let token = cookies.get(AUTHOR_COOKIE_NAME);
	if (!token || token.length < 16) {
		token = randomHex(24);
		setTokenCookie(cookies, token, isHttps);
	}

	const tokenHash = await sha256Hex(token);
	const existing = await db.select().from(authors).where(eq(authors.tokenHash, tokenHash)).get();
	if (existing) return toAuthorDTO(existing);

	const now = Date.now();
	const id = randomHex(6);
	const nickname = generateNickname();

	await db
		.insert(authors)
		.values({
			id,
			tokenHash,
			nickname,
			influence: 0,
			spent: 0,
			shibaStyle: null,
			noteCount: 0,
			createdAt: now,
			updatedAt: now
		})
		.onConflictDoNothing();

	const created = await db.select().from(authors).where(eq(authors.tokenHash, tokenHash)).get();
	if (!created) {
		throw new Error('Failed to create author.');
	}

	if (d1 && !created.shibaStyle) {
		const { shibaStyle } = await grantStarterItems(d1, created.id);
		return { ...toAuthorDTO(created), shibaStyle };
	}

	return toAuthorDTO(created);
}

export async function updateAuthorNickname(
	db: AppDatabase,
	authorId: string,
	rawNickname: string
): Promise<AuthorDTO> {
	const nickname = rawNickname.replaceAll(/\s+/g, ' ').trim();
	if (!nickname) throw new Error('NICKNAME_EMPTY');
	if (nickname.length > MAX_NICKNAME_LENGTH) throw new Error('NICKNAME_TOO_LONG');

	const now = Date.now();
	await db
		.update(authors)
		.set({ nickname, updatedAt: now })
		.where(eq(authors.id, authorId));

	const updated = await db.select().from(authors).where(eq(authors.id, authorId)).get();
	if (!updated) throw new Error('AUTHOR_NOT_FOUND');
	return toAuthorDTO(updated);
}

export async function getAuthorRank(db: AppDatabase, author: AuthorDTO): Promise<number> {
	const ahead = await db
		.select({ total: count() })
		.from(authors)
		.where(
			or(
				gt(authors.influence, author.influence),
				and(eq(authors.influence, author.influence), gt(authors.noteCount, author.noteCount))
			)
		)
		.get();

	return (ahead?.total ?? 0) + 1;
}

export async function getLeaderboard(
	db: AppDatabase,
	limit = 30
): Promise<RankedAuthorDTO[]> {
	const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
	const rows = await db
		.select()
		.from(authors)
		.orderBy(desc(authors.influence), desc(authors.noteCount), authors.createdAt)
		.limit(safeLimit)
		.all();

	let currentRank = 0;
	let lastKey = '';
	return rows.map((row, idx) => {
		const key = `${row.influence}:${row.noteCount}`;
		if (key !== lastKey) {
			currentRank = idx + 1;
			lastKey = key;
		}
		return {
			...toAuthorDTO(row),
			rank: currentRank
		};
	});
}
