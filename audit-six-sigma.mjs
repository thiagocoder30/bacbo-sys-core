import fs from 'fs';

console.log('======================================================');
console.log('🛡️  AUDITORIA SIX SIGMA - BACBO.SYS CORE');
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

inspect('./src/infrastructure/memory/RingBuffer.ts', [
  { mustHave: true, pattern: 'pop(', severity: 'PERF', msg: 'Sem pop() O(1).', okMsg: 'pop() O(1) presente.' }
]);

inspect('./src/application/BacBoOrchestrator.ts', [
  { mustHave: false, pattern: '../presentation/', severity: 'ARCH', msg: 'Application importa Presentation.', okMsg: 'Isolamento de camadas ok.' }
]);

inspect('./src/application/paper-trading/PaperCampaignUseCase.ts', [
  { mustHave: true, pattern: 'this.balance += amount;', severity: 'DOMAIN', msg: 'Push TIE não retorna 100%.', okMsg: 'Push TIE 100% implementado.' },
  { mustHave: false, pattern: '* 0.9', severity: 'DOMAIN', msg: 'Ainda usa 90% (retention).', okMsg: 'Sem retention 90%.' }
]);

inspect('./src/application/engines/TrendStreakEngine.ts', [
  { mustHave: true, pattern: 'binomialTail', severity: 'ASSERTIVIDADE', msg: 'Chop sem teste binomial.', okMsg: 'Chop binomial presente.' },
  { mustHave: true, pattern: 'CHOP_WINDOW = 12', severity: 'ASSERTIVIDADE', msg: 'Chop window != 12.', okMsg: 'Chop window = 12.' }
]);

inspect('./src/application/engines/LongTailTieEngine.ts', [
  { mustHave: true, pattern: 'eliteTrigger ? this.ELITE_EXPECTED', severity: 'DOMAIN', msg: 'expectedFrequency fixo.', okMsg: 'expectedFrequency por tier.' }
]);

inspect('./src/presentation/stores/gameStore.ts', [
  { mustHave: false, pattern: 'localStorage.setItem', severity: 'ARCH', msg: 'gameStore acessa localStorage direto.', okMsg: 'gameStore delega ao repository.' },
  { mustHave: true, pattern: 'deps.roundRepo', severity: 'ARCH', msg: 'gameStore não usa IRoundRepository.', okMsg: 'gameStore usa IRoundRepository.' },
  { mustHave: true, pattern: 'MIN_SAMPLE_SIZE', severity: 'UX', msg: 'Sem MIN_SAMPLE_SIZE.', okMsg: 'Gate de warmup presente.' }
]);

console.log('\n------------------------------------------------------');
console.log(`📊 TOTAL DE PONTOS DE MELHORIA: ${issues}`);
console.log('------------------------------------------------------\n');
