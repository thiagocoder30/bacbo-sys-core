import type { AnalysisPayload } from '../BacBoOrchestrator';
import type { Round } from '../../core/entities/Round';

export interface SignalEntry {
  roundId: string;
  ts: number;
  strategy: string;
  profile: string;
  side: 'PLAYER' | 'BANKER';
  result: 'HIT' | 'MISS' | 'TIE';
}

export interface StrategyStats {
  strategy: string;
  hits: number;
  misses: number;
  ties: number;
  rate: number;
  low: number;
  high: number;
  reading: string;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEY = '@BacBoCore:signalLog';
const MAX_ENTRIES = 5000;
const MIN_SAMPLE = 100;

/** Registra o sinal ANTES do resultado e mede o acerto de cada padrão. */
export class SignalLog {
  private entries: SignalEntry[] = [];
  private pending: Pick<SignalEntry, 'strategy' | 'profile' | 'side'> | null = null;

  constructor(private readonly store?: KeyValueStore) {
    try {
      const saved = JSON.parse(store?.getItem(KEY) ?? '[]');
      if (Array.isArray(saved)) this.entries = saved;
    } catch {
      this.entries = [];
    }
  }

  /** Guarda o sinal válido para a próxima rodada (ou limpa, se não houver entrada). */
  public setPending(analysis: AnalysisPayload | null): void {
    const status = analysis?.verdict.status ?? '';
    const side = status.startsWith('ENTER_PLAYER') ? 'PLAYER' : status.startsWith('ENTER_BANKER') ? 'BANKER' : null;
    this.pending = analysis && side
      ? { side, profile: analysis.profile, strategy: analysis.strategyTag.replace(' + TIE', '') }
      : null;
  }

  public settle(round: Round): void {
    if (!this.pending) return;
    const winner = round.getWinner();
    this.entries.push({
      ...this.pending,
      roundId: round.getId(),
      ts: round.getTimestamp(),
      result: winner === 'TIE' ? 'TIE' : winner === this.pending.side ? 'HIT' : 'MISS'
    });
    this.entries = this.entries.slice(-MAX_ENTRIES);
    this.pending = null;
    this.save();
  }

  /** Desfazer: remove o registro de rodadas posteriores à última que restou. */
  public undo(lastRemaining: Round | undefined): void {
    this.pending = null;
    if (!lastRemaining) return;
    this.entries = this.entries.filter(e => e.ts <= lastRemaining.getTimestamp());
    this.save();
  }

  public clear(): void {
    this.entries = [];
    this.pending = null;
    this.save();
  }

  public getStats(): StrategyStats[] {
    const names = [...new Set(this.entries.map(e => e.strategy))].sort();
    return names.map(name => this.statsFor(name));
  }

  public statsFor(strategy: string): StrategyStats {
    const list = this.entries.filter(e => e.strategy === strategy);
    const hits = list.filter(e => e.result === 'HIT').length;
    const misses = list.filter(e => e.result === 'MISS').length;
    const n = hits + misses;
    const z = 1.96;
    const p = n ? hits / n : 0;
    const d = 1 + (z * z) / (n || 1);
    const center = p + (z * z) / (2 * (n || 1));
    const margin = z * Math.sqrt((p * (1 - p)) / (n || 1) + (z * z) / (4 * (n || 1) ** 2));
    const low = n ? (center - margin) / d : 0;
    const high = n ? (center + margin) / d : 1;
    const reading =
      n < MIN_SAMPLE ? 'amostra pequena'
        : low > 0.5 ? 'acima de 50%, confirmar'
          : high < 0.5 ? 'abaixo de 50%'
            : 'compatível com acaso';
    return { strategy, hits, misses, ties: list.length - n, rate: p, low, high, reading };
  }

  private save(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify(this.entries));
    } catch {
      // Sem espaço ou armazenamento bloqueado: mantém só em memória.
    }
  }
}
