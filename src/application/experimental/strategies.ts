import type { Round } from '../../core/entities/Round';

/** Estratégias EM TESTE: servem para medir em mesa real, sem vantagem comprovada. */
export type Side = 'PLAYER' | 'BANKER';
type Column = { side: Side; n: number };
type Rule = (h: Side[], col: Column[]) => Side | null;

const inv = (s: Side): Side => (s === 'PLAYER' ? 'BANKER' : 'PLAYER');
const last = <T>(a: T[], back = 1): T => a[a.length - back];

const RULES: Record<string, Rule> = {
  'Repetir o último': h => last(h),
  'Inverter o último': h => inv(last(h)),
  'Maioria das últimas 10': h => {
    const p = h.slice(-10).filter(x => x === 'PLAYER').length;
    return p === 5 ? null : p > 5 ? 'PLAYER' : 'BANKER';
  },
  'Quebrar sequência de 3': (h, col) => (last(col).n >= 3 ? inv(last(h)) : null),
  'Seguir sequência de 3': (h, col) => (last(col).n >= 3 ? last(h) : null),
  'Big Road': (h, col) =>
    col.length < 2 ? null : last(col).n < last(col, 2).n ? last(h) : inv(last(h)),
  'Ping-pong 1-1': (h, col) =>
    col.length >= 4 && col.slice(-4).every(c => c.n === 1) ? inv(last(h)) : null
};

export const TEST_NAMES = Object.keys(RULES);

/** Palpite de cada estratégia para a próxima rodada (mínimo de 10 rodadas sem empate). */
export function testSignals(rounds: readonly Round[]): { strategy: string; side: Side }[] {
  const h: Side[] = [];
  const col: Column[] = [];
  for (const r of rounds) {
    const w = r.getWinner();
    if (w === 'TIE') continue;
    h.push(w);
    if (col.length && last(col).side === w) last(col).n++;
    else col.push({ side: w, n: 1 });
  }
  if (h.length < 10) return [];
  return TEST_NAMES.flatMap(strategy => {
    const side = RULES[strategy](h, col);
    return side ? [{ strategy, side }] : [];
  });
}
