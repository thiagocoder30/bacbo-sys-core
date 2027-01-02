# BACBO.SYS CORE
# ESPECIFICAÇÃO TÉCNICA F1-A — VERSÃO 1.0

**Projeto:** BACBO.SYS CORE
**Versão de referência:** 2.0.0
**Branch de auditoria:** experimental
**Commit de referência:** e2375734bd919acb9fd8749abae0d9bf10fa5add
**Status:** Especificação consolidada
**Implementação:** NÃO AUTORIZADA

---

## 1. OBJETIVO

Garantir a integridade da origem das rodadas, isolando WARMUP, LIVE e LEGACY.

A F1-A deverá impedir que dados históricos sem classificação confiável contaminem calibração, engines, SignalLog, estratégias experimentais e Paper Trading.

Não pretende demonstrar vantagem estatística das estratégias.

## 2. CLASSIFICAÇÃO DAS RODADAS

### WARMUP

Rodadas exclusivas para calibração.

- Permanecem visíveis no histórico.
- Alimentam exclusivamente a contagem de calibração.
- Não alimentam engines.
- Não alimentam SignalLog.
- Não alimentam estratégias experimentais.
- Não liquidam apostas.
- Não integram métricas operacionais.

### LIVE

Rodadas operacionais.

- Permanecem visíveis no histórico.
- Alimentam engines e orquestrador.
- Alimentam SignalLog.
- Alimentam estratégias experimentais.
- Alimentam Paper Trading.
- Integram estatísticas operacionais.
- Não contam para calibração.

### LEGACY / UNCLASSIFIED

Rodadas sem origem comprovável ou com origem inválida.

- Permanecem visíveis no histórico.
- São preservadas na persistência e nos backups.
- Não alimentam engines.
- Não alimentam SignalLog operacional.
- Não alimentam estratégias experimentais.
- Não liquidam apostas.
- Não alimentam métricas operacionais.
- Não contam como WARMUP ou LIVE.
- Nunca são promovidas automaticamente para outra origem.

**Regra fundamental:** origem ausente ou inválida resulta em LEGACY, nunca em LIVE.

## 3. GATES INDEPENDENTES

O sistema deverá manter três contagens independentes:

- `warmupCount`
- `liveCount`
- `legacyCount`

É proibido calcular WARMUP como diferença entre total e LIVE.

### Gate de calibração

`warmupCount >= 6`

Somente WARMUP satisfaz esse requisito.

### Gate operacional

`liveCount >= 6`

Somente LIVE satisfaz esse requisito.

### Gate final de análise

`calibrationComplete && liveCount >= 6`

A análise operacional somente poderá ocorrer quando ambos os requisitos forem satisfeitos.

Se qualquer condição não for satisfeita:

- Não executar análise operacional.
- Não alimentar engines.
- Não gerar sinais operacionais.
- Limpar ou neutralizar sinais pendentes.
- Não executar estratégias experimentais com amostra insuficiente.
- Não atualizar contagens de espera com rodadas não LIVE.

A interface deverá informar qual requisito está pendente.

## 4. ENTIDADE ROUND

A entidade deverá aceitar três origens:

- `WARMUP`
- `LIVE`
- `LEGACY`

Requisitos:

1. Validar a origem em tempo de execução nas fronteiras de entrada.
2. Ausência de origem resulta em LEGACY.
3. Origem inválida resulta em LEGACY.
4. A origem permanece imutável.
5. `isLive()` retorna verdadeiro exclusivamente para LIVE.
6. A consulta de origem distingue as três categorias.

O padrão atual de criação de Round não deverá ser alterado sem revisão de todos os callsites e helpers de teste.

## 5. PERSISTÊNCIA

### IndexedDB

- Preservar a origem.
- Ausência de origem resulta em LEGACY.
- Origem inválida resulta em LEGACY.
- Preservar ID, timestamp, inputMode, vencedor e somas.
- Nunca promover dados antigos para LIVE.

### LocalStorage

Aplicar as mesmas regras do IndexedDB.

### Persistência da calibração

A confirmação da calibração deverá depender do resultado real da gravação.

- A operação deverá aguardar o resultado do repositório.
- Falha não poderá produzir confirmação falsa.
- A interface deverá apresentar o erro.
- O estado deverá permanecer seguro após falha.
- No carregamento, a flag persistida será revalidada pela quantidade real de WARMUP.

A API síncrona atual de `setWarmedUp` deverá ser revisada para suportar corretamente o resultado assíncrono.

## 6. BACKUP E RESTAURAÇÃO

### Exportação

Preservar a origem de cada rodada.

### Importação

Normalizar os registros antes da persistência:

- Origin ausente: LEGACY.
- Origin inválido: LEGACY.
- Origin válido: preservar.
- Nunca promover dados antigos para LIVE ou WARMUP.

A validação temporária de Round não poderá mascarar ausência de origem.

Backups antigos estruturalmente válidos deverão continuar sendo aceitos.

## 7. GAMESTORE E CALIBRAÇÃO

A gameStore deverá separar o total de registros das contagens por origem.

- `setWarmedUp(true)` exige seis WARMUP.
- `loadFromStorage()` revalida a flag usando somente WARMUP.
- LIVE não completa calibração.
- LEGACY não completa calibração.
- Menos de seis WARMUP desativa a calibração.
- A contagem total permanece distinta da amostra LIVE.

### Undo WARMUP

O Undo deverá remover especificamente a última WARMUP, identificada pelo ID.

Não poderá remover LIVE ou LEGACY.

Deverá funcionar mesmo depois da calibração.

Se restarem menos de seis WARMUP, a calibração será desativada.

## 8. APP E ORQUESTRADOR

### App.svelte

O fluxo central de análise deverá utilizar exclusivamente LIVE antes de chamar:

- BacBoOrchestrator.
- SignalLog.
- Estratégias experimentais.
- testLog.
- countWaiting.

Todos os caminhos de execução deverão passar pelo mesmo gate central, incluindo inicialização, carregamento, eventos de rodadas, alterações de perfil e estratégia, nova sessão e limpeza do SignalLog.

### BacBoOrchestrator

Implementar filtragem interna de LIVE como defesa em profundidade.

Mesmo recebendo uma lista misturada, somente LIVE poderá chegar às engines.

`sampleSize` deverá representar a quantidade de LIVE efetivamente utilizada.

## 9. SIGNALLOG

### Novos registros

Somente LIVE poderá liquidar sinais pendentes e gerar entradas operacionais.

WARMUP e LEGACY não poderão consumir sinais pendentes.

Novas entradas deverão preservar a identidade da rodada.

### Registros históricos sem origem confiável

- Preservar para consulta histórica.
- Identificar como não classificados quando aplicável.
- Excluir das métricas operacionais.
- Não promover automaticamente para LIVE.

Reconstrução de origem somente será permitida mediante correspondência exata e inequívoca com rodada persistida de origem confiável.

Timestamp isolado não é suficiente.

### Undo

A reversão completa do SignalLog por identidade exata pertence à F1-B.

Na F1-A, o requisito é impedir novas entradas operacionais originadas por WARMUP e LEGACY.

## 10. PAPER TRADING

`reconcileRound()` deverá rejeitar qualquer rodada que não seja LIVE antes de qualquer mutação de estado.

WARMUP e LEGACY não poderão:

- Liquidar apostas.
- Modificar saldo.
- Modificar ledger.
- Atualizar drawdown.
- Atualizar métricas.
- Avançar cooldown.
- Criar pontos de Undo.
- Alterar circuit breakers.

A proteção deverá existir dentro do próprio caso de uso, independentemente da interface.

## 11. HISTÓRICO E INTERFACE

O histórico deverá exibir as três origens.

- LIVE com identificação própria.
- WARMUP com identificação própria.
- LEGACY com identificação própria e distinta de WARMUP.

Nenhuma categoria será ocultada automaticamente.

As contagens deverão separar LIVE, WARMUP e LEGACY.

A identificação deverá ser preservada nas visualizações compacta e completa.

## 12. ARQUIVOS ENVOLVIDOS

### Entidade e persistência

- `src/core/entities/Round.ts`
- `src/infrastructure/database/bacboDb.ts`
- `src/infrastructure/database/IndexedDBRoundRepository.ts`
- `src/infrastructure/database/LocalStorageRoundRepository.ts`
- `src/infrastructure/database/LocalStorageConfigRepository.ts`
- `src/application/ports/IRepository.ts`

### Backup

- `src/infrastructure/backup/backupFormat.ts`
- `src/infrastructure/backup/backupStorage.ts`

### Aplicação

- `src/presentation/stores/gameStore.ts`
- `src/presentation/views/App.svelte`
- `src/presentation/components/WarmupPad.svelte`
- `src/presentation/components/InputPad.svelte`
- `src/presentation/components/Roadmap.svelte`
- `src/application/BacBoOrchestrator.ts`

### SignalLog e Paper Trading

- `src/application/signal-log/SignalLog.ts`
- `src/application/paper-trading/PaperCampaignUseCase.ts`

Os caminhos deverão ser confirmados novamente antes da implementação.

## 13. CRITÉRIOS DE ACEITAÇÃO

| ID | Critério |
|---|---|
| AC01 | Origem ausente na persistência resulta em LEGACY. |
| AC02 | Origem inválida na persistência resulta em LEGACY. |
| AC03 | Backup antigo sem origem é restaurado como LEGACY. |
| AC04 | Backup com origem inválida é restaurado como LEGACY. |
| AC05 | WARMUP permanece visível e não alimenta operação. |
| AC06 | LIVE permanece visível e não alimenta calibração. |
| AC07 | LEGACY permanece visível e não alimenta calibração ou operação. |
| AC08 | Calibração exige seis WARMUP. |
| AC09 | Operação exige seis LIVE e calibração concluída. |
| AC10 | Orquestrador filtra internamente somente LIVE. |
| AC11 | SignalLog não liquida sinais com WARMUP ou LEGACY. |
| AC12 | Paper Trading rejeita WARMUP e LEGACY antes de mutações. |
| AC13 | Undo WARMUP remove a última WARMUP pelo ID correto. |
| AC14 | Undo WARMUP não remove LIVE ou LEGACY. |
| AC15 | Persistência não confirma calibração em caso de falha. |
| AC16 | Histórico e contagens distinguem as três origens. |
| AC17 | Nenhum fluxo de análise utiliza rodadas não LIVE. |
| AC18 | Dados antigos nunca são promovidos automaticamente. |

## 14. MATRIZ DE TESTES OBRIGATÓRIOS

### Round

- Criar rodadas com as três origens.
- Testar `isLive()` para cada origem.
- Testar origem ausente e inválida nas fronteiras de entrada.
- Verificar imutabilidade.
- Auditar callsites e helpers existentes.

### IndexedDB e LocalStorage

- Carregar registro antigo sem origin.
- Carregar origin inválido.
- Carregar mistura de WARMUP, LIVE e LEGACY.
- Preservar todos os campos relevantes.
- Salvar e carregar novamente sem alterar origem.

### Backup

- Importar backup antigo sem origin.
- Importar backup com origin inválido.
- Importar backup misto.
- Exportar e importar novamente.
- Verificar que LEGACY não se transforma em LIVE.

### gameStore

- Exatamente seis WARMUP.
- Cinco WARMUP e seis LIVE.
- Cinco WARMUP e muitas LEGACY.
- Seis WARMUP e cinco LIVE.
- Seis WARMUP e seis LIVE.
- Remover última WARMUP.
- Remover WARMUP após calibração.
- Garantir que LIVE e LEGACY não sejam removidas pelo Undo WARMUP.
- Simular falha na persistência da configuração.

### App e Orquestrador

- Enviar lista com as três origens.
- Verificar que somente LIVE chega às engines.
- Verificar `sampleSize`.
- Testar menos de seis LIVE.
- Testar calibração incompleta.
- Testar inicialização com dados mistos.
- Testar alterações de perfil e estratégia.
- Testar limpeza de sinais pendentes.

### SignalLog

- LIVE liquida sinal pendente.
- WARMUP não liquida sinal pendente.
- LEGACY não liquida sinal pendente.
- Registros históricos não classificados são excluídos das métricas operacionais.
- Preservar registros históricos.
- Testar identificação por roundId quando houver origem confiável.

### Paper Trading

- LIVE liquida normalmente.
- WARMUP não altera estado.
- LEGACY não altera estado.
- Rejeição não cria UndoPoint.
- Rejeição não avança cooldown.
- Rejeição não modifica saldo, ledger ou métricas.

### Interface

- Exibir as três contagens.
- Diferenciar visualmente as três origens.
- Preservar LEGACY no histórico.
- Exibir corretamente o estado de calibração.
- Exibir indisponibilidade operacional quando faltarem LIVE.

## 15. DIVISÃO DE ESCOPO

### F1-A — Integridade de origem

Inclui classificação WARMUP/LIVE/LEGACY, persistência, backup, gates, isolamento dos consumidores, Undo WARMUP, proteção Paper Trading e preservação do histórico.

### F1-B — Undo e SignalLog

Fica para etapa posterior:

- Reversão por identidade exata.
- Eliminar dependência de timestamp para Undo.
- Consistência entre SignalLog, testLog e rodada removida.
- Tratamento de IDs duplicados ou inexistentes.
- Testes de reversão e recuperação.

### F1-C — Persistência e concorrência

Fica para etapa posterior:

- Serialização de operações IndexedDB.
- Concorrência entre flush, clear e delete.
- Prevenção de ressurreição de registros.
- Propagação de erros.
- Garantia de conclusão das gravações.
- Testes de concorrência e consistência.

## 16. LIMITES E PROIBIÇÕES

Durante a F1-A:

- Não implementar Big Road.
- Não adicionar engines ou estratégias.
- Não alterar thresholds estatísticos.
- Não modificar o modelo de pontuação.
- Não afirmar vantagem estatística.
- Não excluir dados LEGACY.
- Não converter LEGACY automaticamente.
- Não alterar o padrão de criação de Round sem auditoria.
- Não iniciar F1-B ou F1-C antecipadamente.
- Não realizar alterações fora do escopo aprovado.

## 17. PROCEDIMENTO DE IMPLEMENTAÇÃO FUTURA

A implementação somente poderá começar após autorização expressa.

Quando autorizada:

1. Confirmar branch, commit e estado limpo do Git.
2. Reinspecionar arquivos e callsites.
3. Definir ordem de implementação.
4. Aplicar alterações em etapas pequenas.
5. Executar testes direcionados após cada etapa.
6. Executar a suíte completa.
7. Verificar compatibilidade dos dados antigos.
8. Revisar o diff integral.
9. Confirmar que não existem alterações fora do escopo.
10. Entregar relatório final com resultados reais.

## 18. REGRA DE BRANCHES

A branch `experimental` é destinada exclusivamente à auditoria, preparação técnica e testes.

A implementação definitiva da F1-A deverá ocorrer posteriormente na branch `main`, somente após autorização expressa.

É proibido:

- Implementar a F1-A na `experimental`.
- Fazer merge automático da `experimental` para a `main`.
- Alterar a `main` durante esta etapa de preparação.
- Transportar alterações sem revisão e autorização.

A documentação da F1-A poderá ser registrada na `experimental`, sem modificar código.

## 19. DEFINIÇÃO DE CONCLUSÃO

A F1-A estará concluída quando:

- Todos os critérios AC01–AC18 forem atendidos.
- Todos os testes obrigatórios forem executados.
- Não houver regressões conhecidas.
- Dados antigos forem preservados e classificados com segurança.
- Consumidores operacionais estiverem protegidos contra WARMUP e LEGACY.
- A revisão final confirmar aderência à especificação.

---

**STATUS:** ESPECIFICAÇÃO TÉCNICA F1-A v1.0 CONSOLIDADA.

**IMPLEMENTAÇÃO:** NÃO AUTORIZADA.

**BRANCH DE DOCUMENTAÇÃO:** experimental.

**BRANCH DE IMPLEMENTAÇÃO FUTURA:** main, mediante autorização expressa.
