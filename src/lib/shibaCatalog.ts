import type { ShibaItemCategory, ShibaItemRarity, ShibaStyle } from './types.ts';

export const GACHA_COST = 2;
export const GACHA_DUPLICATE_REFUND = 1;

export const GACHA_RARITY_WEIGHTS: Record<ShibaItemRarity, number> = {
	common: 65,
	rare: 28,
	legendary: 7
};

export interface CoatPalette {
	fur: string;
	inner: string;
	muzzle: string;
	crease: string;
	ink: string;
}

export interface ShibaCatalogItem {
	id: string;
	category: ShibaItemCategory;
	code: string;
	name: string;
	rarity: ShibaItemRarity;
	/** Shop buy price in 개껌. `null` means gacha-only. */
	price: number | null;
	/** Never drops from gacha. */
	shopOnly?: boolean;
}

export const COAT_PALETTES: Record<string, CoatPalette> = {
	red: { fur: '#df9148', inner: '#f4d3a8', muzzle: '#fff7ea', crease: 'rgba(92,50,18,0.18)', ink: '#2c231f' },
	cream: { fur: '#e5c694', inner: '#f7e7cb', muzzle: '#fffcf5', crease: 'rgba(110,80,40,0.16)', ink: '#2c231f' },
	blacktan: { fur: '#4d433d', inner: '#7a6c63', muzzle: '#f4e3cd', crease: 'rgba(0,0,0,0.22)', ink: '#1d1815' },
	sesame: { fur: '#a68b76', inner: '#d9c6b7', muzzle: '#f7f1e8', crease: 'rgba(60,44,32,0.18)', ink: '#26201c' },
	apricot: { fur: '#e8a878', inner: '#f7d8c0', muzzle: '#fff9f2', crease: 'rgba(120,66,34,0.16)', ink: '#2c231f' },
	silver: { fur: '#a8b2be', inner: '#d8e0e8', muzzle: '#f7f9fc', crease: 'rgba(42,52,68,0.2)', ink: '#22262e' },
	midnight: { fur: '#33374d', inner: '#666d91', muzzle: '#e9ecf5', crease: 'rgba(0,0,0,0.26)', ink: '#181a24' },
	gold: { fur: '#f2b738', inner: '#fce19a', muzzle: '#fffbe6', crease: 'rgba(130,82,8,0.22)', ink: '#2b2010' },
	sakura: { fur: '#e6a0b0', inner: '#f7d4dc', muzzle: '#fff5f7', crease: 'rgba(128,46,66,0.18)', ink: '#2e1d22' }
};

export const DEFAULT_COAT_CODES = ['red', 'cream', 'blacktan', 'sesame', 'apricot'] as const;

export const SHIBA_CATALOG: readonly ShibaCatalogItem[] = [
	// Bodies (everyone starts as the four-legged dog)
	{ id: 'body:potato', category: 'body', code: 'potato', name: '감자', rarity: 'legendary', price: 30, shopOnly: true },

	// Coats
	{ id: 'coat:red', category: 'coat', code: 'red', name: '레드', rarity: 'common', price: 3 },
	{ id: 'coat:cream', category: 'coat', code: 'cream', name: '크림', rarity: 'common', price: 3 },
	{ id: 'coat:blacktan', category: 'coat', code: 'blacktan', name: '블랙탄', rarity: 'common', price: 3 },
	{ id: 'coat:sesame', category: 'coat', code: 'sesame', name: '세서미', rarity: 'common', price: 3 },
	{ id: 'coat:apricot', category: 'coat', code: 'apricot', name: '살구', rarity: 'common', price: 3 },
	{ id: 'coat:silver', category: 'coat', code: 'silver', name: '실버', rarity: 'rare', price: 10 },
	{ id: 'coat:midnight', category: 'coat', code: 'midnight', name: '미드나잇', rarity: 'rare', price: 10 },
	{ id: 'coat:gold', category: 'coat', code: 'gold', name: '황금 시바', rarity: 'legendary', price: null },
	{ id: 'coat:sakura', category: 'coat', code: 'sakura', name: '벚꽃 시바', rarity: 'legendary', price: null },

	// Accessories
	{ id: 'acc:round_glasses', category: 'accessory', code: 'round_glasses', name: '둥근안경', rarity: 'common', price: 3 },
	{ id: 'acc:square_glasses', category: 'accessory', code: 'square_glasses', name: '사각안경', rarity: 'common', price: 3 },
	{ id: 'acc:red_tie', category: 'accessory', code: 'red_tie', name: '빨간넥타이', rarity: 'common', price: 3 },
	{ id: 'acc:blue_tie', category: 'accessory', code: 'blue_tie', name: '파란넥타이', rarity: 'common', price: 3 },
	{ id: 'acc:bowtie', category: 'accessory', code: 'bowtie', name: '나비넥타이', rarity: 'common', price: 3 },
	{ id: 'acc:beret', category: 'accessory', code: 'beret', name: '베레모', rarity: 'common', price: 3 },
	{ id: 'acc:monocle', category: 'accessory', code: 'monocle', name: '모노클', rarity: 'rare', price: 10 },
	{ id: 'acc:sunglasses', category: 'accessory', code: 'sunglasses', name: '선글라스', rarity: 'rare', price: 10 },
	{ id: 'acc:headphones', category: 'accessory', code: 'headphones', name: '헤드폰', rarity: 'rare', price: 10 },
	{ id: 'acc:gradcap', category: 'accessory', code: 'gradcap', name: '학사모', rarity: 'rare', price: 10 },
	{ id: 'acc:crown', category: 'accessory', code: 'crown', name: '황금 왕관', rarity: 'legendary', price: null },
	{ id: 'acc:mic', category: 'accessory', code: 'mic', name: '마이크', rarity: 'legendary', price: null },

	// Arm motions (all 10)
	{ id: 'arm:alt', category: 'arm', code: 'alt', name: '번갈아 흔들기', rarity: 'common', price: 3 },
	{ id: 'arm:sync', category: 'arm', code: 'sync', name: '양손 파닥파닥', rarity: 'common', price: 3 },
	{ id: 'arm:preach', category: 'arm', code: 'preach', name: '한손 열변', rarity: 'common', price: 3 },
	{ id: 'arm:crossed', category: 'arm', code: 'crossed', name: '팔짱', rarity: 'common', price: 3 },
	{ id: 'arm:hips', category: 'arm', code: 'hips', name: '허리에 손', rarity: 'common', price: 3 },
	{ id: 'arm:think', category: 'arm', code: 'think', name: '턱 괴기', rarity: 'common', price: 3 },
	{ id: 'arm:wild', category: 'arm', code: 'wild', name: '마구 휘두르기', rarity: 'rare', price: 10 },
	{ id: 'arm:raise', category: 'arm', code: 'raise', name: '양손 번쩍', rarity: 'rare', price: 10 },
	{ id: 'arm:clutch', category: 'arm', code: 'clutch', name: '머리 감싸기', rarity: 'rare', price: 10 },
	{ id: 'arm:facepalm', category: 'arm', code: 'facepalm', name: '이마 짚기', rarity: 'rare', price: 10 },

	// Leg motions
	{ id: 'leg:planted', category: 'leg', code: 'planted', name: '차분히 서기', rarity: 'common', price: 3 },
	{ id: 'leg:stomp', category: 'leg', code: 'stomp', name: '쿵쿵 구르기', rarity: 'common', price: 3 },
	{ id: 'leg:tap', category: 'leg', code: 'tap', name: '오른발 톡톡', rarity: 'rare', price: 10 },
	{ id: 'leg:slam', category: 'leg', code: 'slam', name: '연속 발구르기', rarity: 'rare', price: 10 },
	{ id: 'leg:turbo', category: 'leg', code: 'turbo', name: '초고속 광기', rarity: 'legendary', price: null },

	// Facial expressions (all 6)
	{ id: 'face:fierce', category: 'face', code: 'fierce', name: '버럭', rarity: 'common', price: 3 },
	{ id: 'face:annoyed', category: 'face', code: 'annoyed', name: '어이없음', rarity: 'common', price: 3 },
	{ id: 'face:skeptical', category: 'face', code: 'skeptical', name: '의심', rarity: 'common', price: 3 },
	{ id: 'face:scowl', category: 'face', code: 'scowl', name: '뾰로통', rarity: 'common', price: 3 },
	{ id: 'face:stubborn', category: 'face', code: 'stubborn', name: '고집', rarity: 'rare', price: 10 },
	{ id: 'face:unhinged', category: 'face', code: 'unhinged', name: '극대노', rarity: 'legendary', price: null }
];

export const GACHA_POOL: readonly ShibaCatalogItem[] = SHIBA_CATALOG.filter((item) => !item.shopOnly);

export const SHIBA_CATALOG_MAP = new Map<string, ShibaCatalogItem>(
	SHIBA_CATALOG.map((item) => [item.id, item])
);

const LEGACY_ITEM_MAP: Record<string, { slot: keyof ShibaStyle; id: string }> = {
	'pose:crossed': { slot: 'arm', id: 'arm:crossed' },
	'pose:hips': { slot: 'arm', id: 'arm:hips' },
	'pose:think': { slot: 'arm', id: 'arm:think' },
	'pose:clutch': { slot: 'arm', id: 'arm:clutch' },
	'pose:facepalm': { slot: 'arm', id: 'arm:facepalm' },
	'pose:turbo': { slot: 'leg', id: 'leg:turbo' }
};

export function normalizeLegacyItemId(itemId: string): string {
	return LEGACY_ITEM_MAP[itemId]?.id ?? itemId;
}

export function parseShibaStyle(raw: string | null | undefined): ShibaStyle | null {
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as Record<string, unknown>;
		if (!parsed || typeof parsed !== 'object') return null;
		const style: ShibaStyle = {};
		const assignSlot = (slot: keyof ShibaStyle, val: unknown) => {
			if (typeof val !== 'string') return;
			const item = SHIBA_CATALOG_MAP.get(val);
			if (item && item.category === slot) {
				style[slot] = val;
			}
		};
		assignSlot('body', parsed.body);
		assignSlot('coat', parsed.coat);
		assignSlot('accessory', parsed.accessory);
		assignSlot('arm', parsed.arm);
		assignSlot('leg', parsed.leg);
		assignSlot('face', parsed.face);
		if (typeof parsed.pose === 'string' && parsed.pose in LEGACY_ITEM_MAP) {
			const mapped = LEGACY_ITEM_MAP[parsed.pose];
			if (!style[mapped.slot]) style[mapped.slot] = mapped.id;
		}
		return Object.keys(style).length > 0 ? style : null;
	} catch {
		return null;
	}
}

export function serializeShibaStyle(style: ShibaStyle | null): string | null {
	if (!style) return null;
	const clean: ShibaStyle = {};
	if (style.body) clean.body = style.body;
	if (style.coat) clean.coat = style.coat;
	if (style.accessory) clean.accessory = style.accessory;
	if (style.arm) clean.arm = style.arm;
	if (style.leg) clean.leg = style.leg;
	if (style.face) clean.face = style.face;
	return Object.keys(clean).length > 0 ? JSON.stringify(clean) : null;
}

export function getItemCode(itemId: string | null | undefined): string | null {
	if (!itemId) return null;
	return SHIBA_CATALOG_MAP.get(normalizeLegacyItemId(itemId))?.code ?? null;
}

export const RARITY_LABEL: Record<ShibaItemRarity, string> = {
	common: '일반',
	rare: '희귀',
	legendary: '전설'
};

export const CATEGORY_LABEL: Record<ShibaItemCategory, string> = {
	body: '몸',
	coat: '털색',
	accessory: '소품',
	arm: '팔',
	leg: '다리',
	face: '표정'
};
