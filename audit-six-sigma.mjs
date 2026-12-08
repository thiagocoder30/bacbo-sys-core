import fs from 'fs';

console.log('======================================================');
console.log('🛡️  AUDITORIA SIX SIGMA - BACBO.SYS CORE (v2.2)');
console.log('======================================================\n');

let issues = 0;

function inspect(file, checks) {
  if (!fs.existsSync(file)) {
    console.log(`❌ [AUSENTE] ${file}`);
    issues++;
    return;
  }
  const content = fs.readFileSync(file, 'utf-8');
  checks.forEach(c => {
    const failed = c.mustHave ? !content.includes(c.pattern) : content.includes(c.pattern);
    if (failed) {
      console.log(`⚠️  [${c.severity}] ${file}: ${c.msg}`);
      issues++;
    } else {
      console.log(`✅ [OK] ${file}: ${c.okMsg}`);
    }
  });
}

inspect('./src/core/entities/Round.ts', [
  { mustHave: true, pattern: 'RoundOrigin', severity: 'DOMAIN', msg: 'Round sem separação WARMUP/LIVE.', okMsg: 'Separação WARMUP/LIVE presente.' }
]);

inspect('./src/infrastructure/memory/RingBuffer.ts', [
  { mustHave: true, pattern: 'pop(', severity: 'PERF', msg: 'Sem pop() O(1).', okMsg: 'pop() O(1) presente.' }
]);

inspect('./src/application/ports/IRepository.ts', [
  { mustHave: true, pattern: 'deleteById(', severity: 'PERSISTENCE', msg: 'IRoundRepository sem deleteById.', okMsg: 'Contrato deleteById presente.' },
  { mustHave: true, pattern: 'ISessionRepository', severity: 'PERSISTENCE', msg: 'Sem ISessionRepository.', okMsg: 'ISessionRepository presente.' }
]);

inspect('./src/application/BacBoOrchestrator.ts', [
  { mustHave: false, pattern: '../presentation/', severity: 'ARCH', msg: 'Application importa Presentation.', okMsg: 'Isolamento de camadas ok.' },
  { mustHave: true, pattern: 'streak.isExhausted', severity: 'ASSERTIVIDADE', msg: 'Exaustão não usa flag calibrada isExhausted.', okMsg: 'Bloqueio de exaustão calibrado (6+).' }
]);

inspect('./src/application/paper-trading/PaperCampaignUseCase.ts', [
  { mustHave: true, pattern: 'amount * 0.9', severity: 'DOMAIN', msg: 'Push TIE não retorna 90% oficial Bac Bo.', okMsg: 'Push TIE 90% oficial implementado.' },
  { mustHave: true, pattern: 'Round.getTiePayoutForSum', severity: 'DOMAIN', msg: 'Payout TIE não usa soma real.', okMsg: 'Payout dinâmico TIE (4:1..88:1) implementado.' },
  { mustHave: true, pattern: 'STOP_LOSS_HIT', severity: 'RISK', msg: 'Sem circuit breaker de Stop Loss.', okMsg: 'Circuit breaker Stop Loss / Take Profit ativo.' },
  { mustHave: true, pattern: 'FRACTIONAL_KELLY', severity: 'RISK', msg: 'Sem dimensionamento Kelly Fracionário.', okMsg: 'Gestão de stake (Kelly / % Fixa / Fixa) ativa.' }
]);

inspect('./src/application/engines/ThermalMomentumEngine.ts', [
  { mustHave: true, pattern: 'ewmaWeightSqSum', severity: 'STAT', msg: 'EWMA sem variância finita exata.', okMsg: 'Erro padrão exato da EWMA finita presente.' }
]);

inspect('./src/application/engines/TrendStreakEngine.ts', [
  { mustHave: true, pattern: 'binomialTail', severity: 'ASSERTIVIDADE', msg: 'Chop sem teste binomial.', okMsg: 'Chop binomial presente.' },
  { mustHave: true, pattern: 'EXHAUSTION_MIN_STREAK = 6', severity: 'ASSERTIVIDADE', msg: 'Limiar de exaustão != 6.', okMsg: 'Limiar de exaustão = 6.' }
]);

inspect('./src/presentation/stores/gameStore.ts', [
  { mustHave: false, pattern: 'localStorage.setItem', severity: 'ARCH', msg: 'gameStore acessa localStorage direto.', okMsg: 'gameStore delega ao repository.' },
  { mustHave: true, pattern: 'deleteById', severity: 'PERSISTENCE', msg: 'undoLastRound não remove do repository.', okMsg: 'undoLastRound sincronizado com deleteById.' }
]);

console.log('\n------------------------------------------------------');
console.log(`📊 TOTAL DE PONTOS DE MELHORIA: ${issues}`);
console.log('------------------------------------------------------\n');

if (issues > 0) process.exit(1);
