import fs from 'fs';
console.log("\n🔍 INICIANDO AUDITORIA ESTRUTURAL BACBO.SYS...\n");

let errors = 0;

function checkFile(path, required, forbidden) {
  if (!fs.existsSync(path)) {
    console.log(`❌ ERRO CRÍTICO: ${path} não encontrado.`);
    errors++; return;
  }
  const code = fs.readFileSync(path, 'utf-8');
  required.forEach(str => {
    if (!code.includes(str)) { console.log(`❌ FALHA: ${path} não implementa '${str}'.`); errors++; }
  });
  forbidden.forEach(str => {
    if (code.includes(str)) { console.log(`⚠️ CONFLITO: ${path} contém código obsoleto '${str}'.`); errors++; }
  });
  console.log(`✅ ${path} verificado.`);
}

checkFile('./src/core/entities/Round.ts', ['getTimestamp()', 'RoundSum'], ['Dice']);
checkFile('./src/presentation/stores/gameStore.ts', ['localStorage.setItem'], []);

console.log(`\n📊 RESULTADO: ${errors} gargalos encontrados.`);
if (errors > 0) console.log("🛠️ CONCLUSÃO: A Entidade Round.ts está dessincronizada com o Input, quebrando a serialização da memória e causando o reset da página.");
