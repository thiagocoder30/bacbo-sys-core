import fs from 'fs';

console.log("======================================================");
console.log("🛡️  AUDITORIA SIX SIGMA - BACBO.SYS CORE");
console.log("======================================================\n");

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

// 1. Verificar RingBuffer O(1) Pop
inspect('./src/infrastructure/memory/RingBuffer.ts', [
  { mustHave: true, pattern: 'pop(', severity: 'PERFORMANCE O(1)', msg: 'Não possui método pop() O(1). O Desfazer está recriando o buffer em O(N).', okMsg: 'Método pop() O(1) presente.' }
]);

// 2. Verificar Violação de Clean Architecture no Orquestrador
inspect('./src/application/BacBoOrchestrator.ts', [
  { mustHave: false, pattern: '../presentation/stores/gameStore', severity: 'CLEAN ARCH', msg: 'Camada Application está importando Presentation (gameStore). Violação de inversão de dependência.', okMsg: 'Isolamento de camadas respeitado.' }
]);

// 3. Verificar Matemática da Cauda Longa
inspect('./src/application/engines/LongTailTieEngine.ts', [
  { mustHave: false, pattern: 'expectedFrequency = 72', severity: 'MATEMÁTICA', msg: 'Frequência esperada hardcoded em 72 para empates 2,3,11,12 (o correto para 2,3,11,12 combinados é 129.6, ou 162 para High e 648 para Extreme).', okMsg: 'Probabilidades de Cauda Longa calibradas.' }
]);

// 4. Verificar Filtro de Chop / Ping-Pong e Z-Score
inspect('./src/application/engines/ThermalMomentumEngine.ts', [
  { mustHave: true, pattern: 'zScore', severity: 'ASSERTIVIDADE', msg: 'Motor usa média simples sem normalização Z-Score ou EWMA (vulnerável a efeito de borda).', okMsg: 'Normalização estatística ativa.' }
]);

inspect('./src/application/engines/TrendStreakEngine.ts', [
  { mustHave: true, pattern: 'chopRate', severity: 'ASSERTIVIDADE', msg: 'Ausência de detector de Ping-Pong (Chop Filter). Risco de mandar surfar em mesa alternada.', okMsg: 'Filtro de Ping-Pong (Chop) ativo.' }
]);

// 5. Verificar Regra dos 90% (Push de Empate) no Paper Trading
inspect('./src/application/paper-trading/PaperCampaignUseCase.ts', [
  { mustHave: true, pattern: '0.9', severity: 'DOMÍNIO FINANCEIRO', msg: 'Paper Trading não aplica a devolução real de 90% (taxa de 10%) quando sai TIE em aposta Player/Banker.', okMsg: 'Regra de Push 90% implementada.' }
]);

console.log("\n------------------------------------------------------");
console.log(`📊 TOTAL DE PONTOS DE MELHORIA SIX SIGMA: ${issues}`);
console.log("------------------------------------------------------\n");
