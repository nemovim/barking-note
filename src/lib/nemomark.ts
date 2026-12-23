import Translator from 'nemomark';

function escapeAttr(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;');
}

const THREAD_ID_RE = /^[a-f0-9]{16,24}$/i;
const SAFE_URL_RE = /^(https?:\/\/|mailto:|\/)/i;

/**
 * Minimal wrapper around `nemomark`.
 * TODO: 보강 작업(// URL 충돌, DOM id 중복, 코드블록/인용/이미지 등)은 추후 이 모듈 또는 nemomark 본체에서 진행.
 */
class BarkingTranslator extends Translator {
	static override parseAnchorAttributes(link: string, name?: string): [string, string, string] {
		const trimmedLink = link.trim();
		const label = escapeAttr((name || trimmedLink).trim());

		if (THREAD_ID_RE.test(trimmedLink)) {
			const href = `/thread/${trimmedLink}`;
			return [escapeAttr(`스레드 ${trimmedLink}`), href, label];
		}

		if (SAFE_URL_RE.test(trimmedLink)) {
			const safe = escapeAttr(trimmedLink);
			return [safe, safe, label];
		}

		return [escapeAttr(trimmedLink), '#', label];
	}
}

export function renderNemomark(raw: string): string {
	if (!raw) return '';
	try {
		return BarkingTranslator.translate(raw, false);
	} catch {
		return escapeAttr(raw).replaceAll('\n', '<br>');
	}
}

export function makePreview(raw: string, maxLength = 42): string {
	const singleLine = raw
		.replaceAll(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
		.replaceAll(/\[\[([^\]]+)\]\]/g, '$1')
		.replaceAll(/(\*\*|\/\/|~~|__|\^\^|,,|\{\{|\}\})/g, '')
		.replaceAll(/^#+\s*/gm, '')
		.replaceAll(/\s+/g, ' ')
		.trim();

	if (singleLine.length <= maxLength) return singleLine || '(빈 메모)';
	return singleLine.slice(0, maxLength - 1).trimEnd() + '…';
}
