# barking-note (무한 댓글창)

글과 댓글의 경계 없이 아무 댓글이나 본문으로 삼아 끝없이 파고드는 트리형 스레드 웹앱입니다.

## 기술 스택
- **Frontend / Fullstack**: SvelteKit 3 + Svelte 5 (Runes) + Vite 8
- **Runtime / Deploy**: Cloudflare Workers (`@sveltejs/adapter-cloudflare`)
- **Database**: Cloudflare D1 (SQLite) + Drizzle ORM
- **Markup**: [`nemomark`](https://github.com/nemovim/nemomark) (`src/lib/nemomark.ts` 래퍼 경유)
- **Graph**: `d3-force` + `<canvas>` 로컬 N-hop 그래프

## 주요 기능
- **포커스 이동형 무한 스레드**: 부모(`parent`) → 현재(`main`) → 댓글(`child`) 이동 및 경로(breadcrumb) 표시
- **가지 그래프**: 현재 노드 주변 1~3hop 트리를 물리 시뮬레이션 캔버스로 시각화 (클릭 이동, 드래그, 확대/축소)
- **랜덤 탐험**: 인덱스 기반(`rand`) 랜덤 점프 — `랜덤` / `끝단(댓글 없음)` / `깊은 곳`
- **증분 폴링**: 탭이 보일 때만 `If-None-Match` ETag로 변경분 확인 (304 응답 시 재렌더링 생략)

## 로컬 실행
```bash
npm install
npm run dev
```

빈 D1 데이터베이스에서는 첫 요청 시 `threads` 테이블과 루트 노드가 자동으로 초기화됩니다. 운영 DB 초기화 SQL은 [`migrations/0000_init.sql`](./migrations/0000_init.sql)에 있습니다.

## 검증 / 빌드
```bash
npm run check
npm run build
npm run preview
```

## 배포 (Cloudflare)
1. `.env.example`을 참고해 Cloudflare D1 환경변수(`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_DATABASE_ID`, `CLOUDFLARE_D1_TOKEN`)를 설정합니다.
2. [`cloudflare.config.ts`](./cloudflare.config.ts)의 D1 바인딩(`barking-note-db`)을 확인하고, `migrations/0000_init.sql` 또는 `npm run db:push`로 스키마를 반영합니다.
3. Cloudflare CLI(`cf deploy`)로 배포합니다.
