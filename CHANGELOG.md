# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [2.0.0] - 2026-11-08

Sprint Enterprise — hardening estrutural, testes, persistência mobile-first e loop de paper trading.

### Added — Opção A · CI
- `.github/workflows/ci.yml`: pipeline em `push`/`PR` com `npm ci` → `check` → `test` → `build` → `audit-six-sigma` → upload do `dist/`. Roda em Node 20, timeout 15min.

### Added — Opção B · IndexedDB
- `IndexedDBRoundRepository` (usa `idb@7.1.1`) substitui `LocalStorageRoundRepository` no singleton do `gameStore`.
- Debounce de 2s / batch de 10 / `visibilitychange → flush` (mobile-first).
- Cap por `maxRounds` (default 1000) via cursor no índice `by-timestamp`.
- `fake-indexeddb@6` + 4 testes de integração (ordem cronológica, limit, clear, `timestamp=0`).

### Added — Opção C · Paper Trading Loop
- `PaperCampaignUseCase` finalmente **instanciado** em `App.svelte` (antes era dead code).
- `PaperTrading.svelte`: painel com saldo, aposta manual em PLAYER/BANKER/TIE, reconciliação automática.
- `InputPad.svelte` emite `{ analysis, round }` para o `PaperCampaignUseCase.reconcileRound()`.
- `tiePayout` dinâmico lido do `LongTailTieEngine` (25:1 elite / 4:1 global).
- 8 testes unitários (payout 1:1, 0.95:1, push 100%, 25:1, validações).

### Added — Sprint anterior (domínio + motores)
- `TrendStreakEngine`: chop detector com teste binomial one-sided (α=0.05, janela 12). Falso positivo em mesa justa: ~22% → ~3.3%.
- `LongTailTieEngine`: `expectedFrequency` e `payoutOdds` variam por tier (ELITE / GLOBAL). Tier `EXTREME` inalcançável removido.
- `PaperCampaignUseCase`: push TIE em Player/Banker a 100% (antes 90%, contradizia `PaperBet`).
- `DomainError.ts`: cast localizado para `Error.captureStackTrace` (V8-only, não declarado no lib do projeto).
- `Round.ts`: `timestamp ?? Date.now()` (antes `||`, engolia `0`); `InvalidEntityIdError` em vez de `new Error`.
- `WarmupPad`: gate real (`MIN_SAMPLE_SIZE = 6`), botão desabilitado abaixo do mínimo.
- `gameStore.undoLastRound`: auto-desativa `isWarmedUp` se undo levar abaixo do mínimo.

### Added — Infra de testes
- `vitest@1.6` + `vitest.config.ts`.
- `npm test` e `npm run test:watch`.
- `audit-six-sigma.mjs` reescrito para a arquitetura pós-refator (10 checks, 0 issues).

### Changed
- `gameStore` deixa de tocar `localStorage` diretamente — delega ao `IRoundRepository` (Clean Architecture).
- `vite.config.ts`: `workbox.mode: 'development'` (fix `Unfinished hook action(s): (terser) renderChunk` no Termux/aarch64).
- `index.html`: bloco condicional `?debug=1` carrega Eruda via CDN (mobile debugging sem DevTools).
- Persistência: O(N) sync/round → **O(N) batch/2s** (≈2000× menos I/O).
- Análise: continua O(N) por round (dívida documentada — próximo sprint pode tornar incremental).

### Removed
- `src/core/value-objects/Dice.ts` (não importado desde `9fe0fd9`).
- `src/core/entities/PaperBet.ts` (regra contraditória vs `PaperCampaignUseCase`).
- `audit.mjs` (obsoleto; `audit-six-sigma.mjs` é canônico).
- `RoundSum.getDifference()` (não usado por nenhum engine).
- Tier `TieTier.EXTREME` (inalcançável).

### Fixed
- `Error.captureStackTrace` quebrando `tsc --strict` (bug pré-existente exposto pelo `npm run build`).
- `vite-plugin-pwa` falhando no Termux (Terser em Worker thread).
- Contradição de domínio: `PaperBet.VOID` vs `PaperCampaignUseCase * 0.9` (unificado em push 100%).
- `expectedFrequency` sempre 130 mesmo em sinal GLOBAL.
- Erros em `InputPad`/`WarmupPad` silenciados (`console.error` só) → agora surface na UI.

### Security
- 18 vulnerabilidades npm conhecidas, todas transitivas via `vite-plugin-pwa@2.x` → `workbox-build@7.4.1` → `@babel/*`, `ajv`, `@rollup/plugin-*`. **Não bloqueiam runtime do app.** Upgrade para `vite-plugin-pwa@3.x` (exige Vite 6+ e Node 20.19+) fica como dívida técnica para sprint futuro.

### Known limitations
- `PaperCampaignUseCase.balance` **não é persistido** entre reloads (reset a cada sessão — intencional: 1 sessão = 1 bankroll).
- `Round.isWarmup` **não é persistido** no IndexedDB (histórico live e warmup compartilham o mesmo store — dívida documentada no relatório P0-1).
- Análise O(N) por round (dívida documentada no relatório P1-5).

---

## [1.0.0] - 2026-10-16

Commit `b9e88ff`: hotfix de domain mismatch em `Round.ts` + persistência.

Formato do bacbo-sys-core herdado.
