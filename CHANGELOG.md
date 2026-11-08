# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [1.1.0] - 2026-11-07

### Added
- **Tests**: 8 testes em `test/engines/` (ThermalMomentum, TrendStreak, LongTailTie) + `vitest` no `package.json`.
- **Infra**: `LocalStorageRoundRepository` e `LocalStorageConfigRepository` implementando `IRoundRepository` e `IConfigRepository` (antes eram só interfaces).
- **Store**: `createGameStore(deps)` factory com gate real (`MIN_SAMPLE_SIZE = 6`).
- **UX**: banner de erro em `App.svelte`, mensagens inline em `InputPad`/`WarmupPad`.
- **Audit**: `audit-six-sigma.mjs` reescrito para a arquitetura pós-refator.
- **vite.config.ts**: `workbox.mode: 'development'` (fix Terser hang no Termux/aarch64).

### Changed
- **gameStore** deixa de tocar `localStorage` diretamente — delega ao `IRoundRepository` (Clean Architecture). Persistência com debounce 2s / batch 10 (O(N) por lote, antes O(N) por round).
- **Chop detector** (`TrendStreakEngine`): janela 8→12, teste binomial one-sided α=0.05. Falso positivo em mesa justa: ~22% → ~3.3%.
- **`LongTailTieEngine`**: `expectedFrequency` e `payoutOdds` variam por tier (`ELITE` / `GLOBAL`), tier `EXTREME` inalcançável removido.
- **`PaperCampaignUseCase`**: push TIE em Player/Banker a 100% (antes 90%, contradizia `PaperBet`); `payoutOdds` vindo do sinal em vez de 26x hardcoded.
- **`Round.ts`**: `timestamp ?? Date.now()` (antes `||`, engolia `0`); `InvalidEntityIdError` em vez de `new Error`.
- **`WarmupPad`**: botão "ATIVAR RADAR" desabilitado até `MIN_SAMPLE_SIZE` rounds (antes liberava com 1).
- **`gameStore.undoLastRound`**: auto-desativa `isWarmedUp` se o undo levar abaixo do mínimo (elimina estado inconsistente).
- **`DomainError.ts`**: cast localizado para `Error.captureStackTrace` (V8-only, não declarado no lib do projeto).

### Removed
- `src/core/value-objects/Dice.ts` (não importado desde o commit `9fe0fd9`).
- `src/core/entities/PaperBet.ts` (regra contraditória vs `PaperCampaignUseCase`).
- `audit.mjs` (obsoleto, `audit-six-sigma.mjs` é canônico).
- Tier `TieTier.EXTREME` (inalcançável pela lógica de trigger).
- `RoundSum.getDifference()` (não usado por nenhum engine).

### Fixed
- Persistência O(N) por round síncrona → O(N) por lote assíncrono (debounce 2s / batch 10).
- `Error.captureStackTrace` quebrando `tsc --strict` (bug pré-existente, exposto pelo `npm run build`).
- `vite-plugin-pwa` falhando no Termux (`Unfinished hook action(s): (terser) renderChunk`).

### Security
- 18 vulnerabilidades npm conhecidas, todas transitivas via `vite-plugin-pwa@2.x` → `workbox-build@7.4.1` → `@babel/*`, `ajv`, `@rollup/plugin-*`. Não bloqueiam runtime do app. Upgrade para `vite-plugin-pwa@3.x` (exige Vite 6+ e Node 20.19+) fica como dívida técnica documentada.
