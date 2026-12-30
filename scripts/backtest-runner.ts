import {
  BacBoOrchestrator,
  type RiskProfile
} from '../src/application/BacBoOrchestrator';
import { PaperCampaignUseCase } from '../src/application/paper-trading/PaperCampaignUseCase';
import { Round, type RoundInputMode } from '../src/core/entities/Round';
import { RoundSum } from '../src/core/value-objects/RoundSum';

type ScenarioId = 'FAIR_2D6' | 'TREND_DRIFT' | 'CHOP_REGIME' | 'DOUBLE_BLOCK_2X2';

interface ScenarioDef {
  id: ScenarioId;
  label: string;
  description: string;
}

interface ProfileAggregate {
  profile: RiskProfile;
  sessions: number;
  totalBets: number;
  wins: number;
  losses: number;
  pushes: number;
  grossProfit: number;
  grossLoss: number;
  netPnlTotal: number;
  roiSumPct: number;
  maxDrawdownPct: number;
  slHits: number;
  tpHits: number;
  byStrategy: Record<string, { bets: number; wins: number; pnl: number }>;
}

const SCENARIOS: ScenarioDef[] = [
  {
    id: 'FAIR_2D6',
    label: '1. MESA JUSTA (2d6 vs 2d6)',
    description: 'Distribuição aleatória pura sem viés (EV teórico -1.13% P/B, -4.48% Tie)'
  },
  {
    id: 'TREND_DRIFT',
    label: '2. TENDÊNCIA TÉRMICA',
    description: 'Sapatos alternando equilíbrio e assimetria direcional de dados'
  },
  {
    id: 'CHOP_REGIME',
    label: '3. MESA PING-PONG (CHOP)',
    description: 'Regime de alta alternância P-B-P-B (~78% troca) com ruído'
  },
  {
    id: 'DOUBLE_BLOCK_2X2',
    label: '4. PADRÃO PARES (BLOCO 2x2)',
    description: 'Estruturas pareadas PP-BB-PP-BB intercaladas com giros neutros'
  }
];

const PROFILES: RiskProfile[] = ['CONSERVATIVE', 'MODERATE', 'AGGRESSIVE'];

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function rollDie(rng: () => number): number {
  return 1 + Math.floor(rng() * 6);
}

function roll2d6(rng: () => number): number {
  return rollDie(rng) + rollDie(rng);
}

function rollBiased2d6(rng: () => number, edgeProb: number): number {
  // Pequeno deslocamento controlado para cima na soma dos dados
  const d1 = rng() < edgeProb ? Math.min(6, rollDie(rng) + 1) : rollDie(rng);
  const d2 = rollDie(rng);
  return d1 + d2;
}

function generateRoundPair(
  scenario: ScenarioId,
  roundIndex: number,
  history: readonly Round[],
  rng: () => number
): { p: number; b: number } {
  if (scenario === 'FAIR_2D6') {
    return { p: roll2d6(rng), b: roll2d6(rng) };
  }

  if (scenario === 'TREND_DRIFT') {
    const phase = Math.floor(roundIndex / 25) % 3;
    if (phase === 0) return { p: rollBiased2d6(rng, 0.36), b: roll2d6(rng) };
    if (phase === 1) return { p: roll2d6(rng), b: rollBiased2d6(rng, 0.36) };
    return { p: roll2d6(rng), b: roll2d6(rng) };
  }

  if (scenario === 'CHOP_REGIME') {
    const isChopPhase = Math.floor(roundIndex / 30) % 2 === 0;
    const last = history.length > 0 ? history[history.length - 1].getWinner() : 'TIE';
    if (isChopPhase && last !== 'TIE' && rng() < 0.78) {
      let p = roll2d6(rng);
      let b = roll2d6(rng);
      if (last === 'PLAYER' && p >= b) [p, b] = [Math.min(p, b), Math.max(p, b) === Math.min(p, b) ? Math.min(12, b + 2) : Math.max(p, b)];
      if (last === 'BANKER' && b >= p) [p, b] = [Math.max(p, b) === Math.min(p, b) ? Math.min(12, p + 2) : Math.max(p, b), Math.min(p, b)];
      return { p, b };
    }
    return { p: roll2d6(rng), b: roll2d6(rng) };
  }

  // DOUBLE_BLOCK_2X2
  const isBlockPhase = Math.floor(roundIndex / 32) % 2 === 0;
  if (isBlockPhase && history.length >= 2 && rng() < 0.76) {
    const w1 = history[history.length - 1].getWinner();
    const w2 = history[history.length - 2].getWinner();
    const desired = w1 !== 'TIE' && w1 !== w2 ? w1 : (w1 === 'PLAYER' ? 'BANKER' : 'PLAYER');
    let p = roll2d6(rng);
    let b = roll2d6(rng);
    if (desired === 'PLAYER' && p <= b) {
      b = Math.max(2, p - 2);
      if (p <= b) p = Math.min(12, b + 2);
    } else if (desired === 'BANKER' && b <= p) {
      p = Math.max(2, b - 2);
      if (b <= p) b = Math.min(12, p + 2);
    }
    return { p, b };
  }

  return { p: roll2d6(rng), b: roll2d6(rng) };
}

function createInitialAggregate(profile: RiskProfile): ProfileAggregate {
  return {
    profile,
    sessions: 0,
    totalBets: 0,
    wins: 0,
    losses: 0,
    pushes: 0,
    grossProfit: 0,
    grossLoss: 0,
    netPnlTotal: 0,
    roiSumPct: 0,
    maxDrawdownPct: 0,
    slHits: 0,
    tpHits: 0,
    byStrategy: {}
  };
}

function simulateScenarioProfile(
  scenario: ScenarioId,
  profile: RiskProfile,
  totalRounds: number,
  inputMode: RoundInputMode
): ProfileAggregate {
  const roundsPerSession = 100;
  const warmupRounds = 8;
  const sessionsCount = Math.max(1, Math.floor(totalRounds / roundsPerSession));
  const agg = createInitialAggregate(profile);
  const orchestrator = new BacBoOrchestrator();

  for (let s = 0; s < sessionsCount; s++) {
    const rng = mulberry32(20261208 + s * 7919 + scenario.length * 131);
    const campaign = new PaperCampaignUseCase({
      initialBankroll: 1000,
      stakeMode: 'FRACTIONAL_KELLY',
      kellyFraction: 0.25,
      stopLossPct: 15,
      takeProfitPct: 25
    });

    const history: Round[] = [];
    let pendingStrategyTag = 'MANUAL';

    for (let r = 0; r < roundsPerSession; r++) {
      const { p, b } = generateRoundPair(scenario, r, history, rng);
      const origin = r < warmupRounds ? 'WARMUP' : 'LIVE';
      const id = `sim_${s}_${r}`;

      let round: Round;
      if (inputMode === 'QUICK') {
        const w = p > b ? 'PLAYER' : (b > p ? 'BANKER' : 'TIE');
        round = Round.createQuick(id, w, r * 1000, origin);
      } else {
        round = Round.create(id, RoundSum.create(p), RoundSum.create(b), r * 1000, origin);
      }

      const antes = campaign.getLedger().length;
      campaign.reconcileRound(round);
      const pernas = campaign.getLedger().slice(antes);
      if (pernas.length > 0) {
        const tag = pendingStrategyTag;
        // WIN% mede só a aposta principal; a cobertura Tie entra no lucro, não no acerto.
        if (pernas[0].outcome === 'WON') agg.wins++;
        else if (pernas[0].outcome === 'LOST') agg.losses++;
        else agg.pushes++;
        if (!agg.byStrategy[tag]) agg.byStrategy[tag] = { bets: 0, wins: 0, pnl: 0 };
        agg.byStrategy[tag].bets++;
        if (pernas[0].outcome === 'WON') agg.byStrategy[tag].wins++;
        agg.byStrategy[tag].pnl += pernas.reduce((t, x) => t + x.pnl, 0);
      }

      history.push(round);
      if (history.length > 200) history.shift();

      if (origin === 'LIVE' && campaign.getStatus() === 'ACTIVE' && !campaign.hasActiveBet()) {
        const cd = campaign.getCooldownStats();
        const analysis = orchestrator.analyze(history, {
          profile,
          consecutiveSignalLosses: cd.consecutiveSignalLosses,
          roundsSinceLastSignalLoss: cd.roundsSinceLastSignalLoss
        });

        const st = analysis.verdict.status;
        if (st === 'ENTER_PLAYER_TIE' || st === 'ENTER_BANKER_TIE') {
          const combo = campaign.calculateComboStake(analysis);
          pendingStrategyTag = analysis.strategyTag;
          campaign.placeComboBet(st === 'ENTER_PLAYER_TIE' ? 'PLAYER' : 'BANKER', combo.primary, combo.tie, st);
        } else if (st === 'ENTER_PLAYER' || st === 'ENTER_BANKER' || st === 'ENTER_TIE') {
          const target = st === 'ENTER_PLAYER' ? 'PLAYER' : (st === 'ENTER_BANKER' ? 'BANKER' : 'TIE');
          const stake = campaign.calculateRecommendedStake(analysis);
          if (stake >= 1) {
            pendingStrategyTag = analysis.strategyTag;
            campaign.placeBet(target, stake, undefined, st);
          }
        }
      }
    }

    const m = campaign.getMetrics();
    agg.sessions++;
    agg.totalBets += m.totalBets;
    agg.grossProfit += m.grossProfit;
    agg.grossLoss += m.grossLoss;
    agg.netPnlTotal += m.netPnl;
    agg.roiSumPct += m.roiPct;
    if (m.maxDrawdownPct > agg.maxDrawdownPct) agg.maxDrawdownPct = m.maxDrawdownPct;
    if (campaign.getStatus() === 'STOP_LOSS_HIT') agg.slHits++;
    if (campaign.getStatus() === 'TAKE_PROFIT_HIT') agg.tpHits++;
  }

  return agg;
}

function pad(str: string, len: number, right = false): string {
  return right ? str.padStart(len) : str.padEnd(len);
}

export async function runBacktest(args: string[]): Promise<void> {
  let totalRounds = 50000;
  let inputMode: RoundInputMode = 'EXACT';

  for (const arg of args) {
    if (arg.startsWith('--rounds=')) {
      const parsed = Number(arg.split('=')[1]);
      if (Number.isFinite(parsed) && parsed >= 1000) totalRounds = Math.floor(parsed);
    } else if (arg.startsWith('--mode=')) {
      const m = arg.split('=')[1]?.toUpperCase();
      if (m === 'QUICK' || m === 'EXACT') inputMode = m;
    }
  }

  const t0 = performance.now();
  console.log('========================================================================================');
  console.log(`🎲 MONTE CARLO BACKTEST — BACBO.SYS CORE v2.3 (${totalRounds.toLocaleString('pt-BR')} rds | Modo: ${inputMode})`);
  console.log('   Gestão: Kelly Fracionário 0.25x | Banca: R$ 1.000 | SL: -15% | TP: +25%');
  console.log('========================================================================================\n');

  for (const sc of SCENARIOS) {
    console.log(`▶ ${sc.label}`);
    console.log(`  ${sc.description}`);
    console.log('  --------------------------------------------------------------------------------------');
    console.log(
      `  ${pad('PERFIL', 13)} | ${pad('ENTRADAS', 8, true)} | ${pad('WIN%', 6, true)} | ${pad('PF', 5, true)} | ${pad('ROI MED', 8, true)} | ${pad('MAX DD', 7, true)} | ${pad('TP / SL', 9, true)} | ESTRATÉGIAS`
    );
    console.log('  --------------------------------------------------------------------------------------');

    for (const prof of PROFILES) {
      const r = simulateScenarioProfile(sc.id, prof, totalRounds, inputMode);
      const decided = r.wins + r.losses;
      const winRate = decided > 0 ? (r.wins / decided) * 100 : 0;
      const pf = r.grossLoss > 0 ? r.grossProfit / r.grossLoss : 0;
      const avgRoi = r.sessions > 0 ? r.roiSumPct / r.sessions : 0;
      const stratSummary = Object.entries(r.byStrategy)
        .map(([k, v]) => `${k}:${v.bets}`)
        .join(' ');

      console.log(
        `  ${pad(prof, 13)} | ${pad(String(r.totalBets), 8, true)} | ${pad(`${winRate.toFixed(1)}%`, 6, true)} | ${pad(pf.toFixed(2), 5, true)} | ${pad(`${avgRoi >= 0 ? '+' : ''}${avgRoi.toFixed(2)}%`, 8, true)} | ${pad(`-${r.maxDrawdownPct.toFixed(1)}%`, 7, true)} | ${pad(`${r.tpHits}/${r.slHits}`, 9, true)} | ${stratSummary || '-'}`
      );
    }
    console.log('');
  }

  const elapsedSec = ((performance.now() - t0) / 1000).toFixed(2);
  console.log('========================================================================================');
  console.log(`✅ Simulação concluída em ${elapsedSec}s (${(totalRounds * SCENARIOS.length * PROFILES.length).toLocaleString('pt-BR')} análises processadas).`);
  console.log('   Dica: rode "npm run backtest -- --mode=QUICK" para comparar o modo 1-Toque.');
  console.log('========================================================================================');
}
