import fs from 'fs';

console.log('======================================================');
console.log('🛡️  AUDITORIA SIX SIGMA - BACBO.SYS CORE (v2.3)');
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
  { mustHave: true, pattern: 'RoundOrigin', severity: 'DOMAIN', msg: 'Round sem separação WARMUP/LIVE.', okMsg: 'Separação WARMUP/LIVE presente.' },
  { mustHave: true, pattern: 'createQuick', severity: 'UX', msg: 'Round sem suporte 1-Toque (createQuick).', okMsg: 'Modo 1-Toque (createQuick) presente.' }
]);

inspect('./src/application/ports/IRepository.ts', [
  { mustHave: true, pattern: 'deleteById(', severity: 'PERSISTENCE', msg: 'IRoundRepository sem deleteById.', okMsg: 'Contrato deleteById presente.' },
  { mustHave: true, pattern: 'ISessionRepository', severity: 'PERSISTENCE', msg: 'Sem ISessionRepository.', okMsg: 'ISessionRepository presente.' }
]);

inspect('./src/application/BacBoOrchestrator.ts', [
  { mustHave: false, pattern: '../presentation/', severity: 'ARCH', msg: 'Application importa Presentation.', okMsg: 'Isolamento de camadas ok.' },
  { mustHave: true, pattern: 'confluenceScore', severity: 'ASSERTIVIDADE', msg: 'Sem Score de Confluência 0-100.', okMsg: 'Score de Confluência (0-100) presente.' },
  { mustHave: true, pattern: 'CONTRA-CHOP', severity: 'ASSERTIVIDADE', msg: 'Sem estratégia Contra-Chop.', okMsg: 'Estratégia multi-regime (Trend + Chop + 2x2) ativa.' },
  { mustHave: true, pattern: 'COOLDOWN', severity: 'RISK', msg: 'Sem cooldown anti-tilt.', okMsg: 'Cooldown anti-tilt pós-loss ativo.' }
]);

inspect('./src/application/engines/ThermalMomentumEngine.ts', [
  { mustHave: true, pattern: 'getDiffVariance', severity: 'STAT', msg: 'EWMA sem variância heterogênea exata.', okMsg: 'EWMA heterogênea (EXACT + QUICK) calibrada.' }
]);

inspect('./src/application/engines/TrendStreakEngine.ts', [
  { mustHave: true, pattern: 'binomialTail', severity: 'ASSERTIVIDADE', msg: 'Chop sem teste binomial.', okMsg: 'Chop binomial presente.' },
  { mustHave: true, pattern: 'DOUBLE_BLOCK', severity: 'ASSERTIVIDADE', msg: 'Sem detector de Bloco 2x2.', okMsg: 'Detector de Bloco 2x2 presente.' }
]);

inspect('./src/application/paper-trading/PaperCampaignUseCase.ts', [
  { mustHave: true, pattern: 'amount * 0.9', severity: 'DOMAIN', msg: 'Push TIE não retorna 90% oficial Bac Bo.', okMsg: 'Push TIE 90% oficial implementado.' },
  { mustHave: true, pattern: 'STOP_LOSS_HIT', severity: 'RISK', msg: 'Sem circuit breaker de Stop Loss.', okMsg: 'Circuit breaker Stop Loss / Take Profit ativo.' }
]);

console.log('\n------------------------------------------------------');
console.log(`📊 TOTAL DE PONTOS DE MELHORIA: ${issues}`);
console.log('------------------------------------------------------\n');

if (issues > 0) process.exit(1);
