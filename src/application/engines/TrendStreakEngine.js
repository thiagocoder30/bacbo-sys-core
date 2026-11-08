import { success, failure } from '../utils/Result';
export class TrendStreakEngine {
    /** 12 não-empates → 11 transições. */
    static CHOP_WINDOW = 12;
    /** Mínimo de transições para poder estatístico. */
    static MIN_TRANSITIONS = 10;
    /** Nível de significância one-sided (H0: alternância = moeda justa). */
    static CHOP_ALPHA = 0.05;
    /** P(X ≥ k) com X ~ Binomial(n, p). */
    static binomialTail(n, k, p = 0.5) {
        let sum = 0;
        for (let i = k; i <= n; i++) {
            let coeff = 1;
            for (let j = 0; j < i; j++)
                coeff = (coeff * (n - j)) / (j + 1);
            sum += coeff * Math.pow(p, i) * Math.pow(1 - p, n - i);
        }
        return sum;
    }
    static analyze(rounds) {
        if (rounds.length === 0)
            return failure(new Error('Sem dados suficientes'));
        const nonTieWinners = [];
        for (let i = 0; i < rounds.length; i++) {
            const w = rounds[i].getWinner();
            if (w === 'PLAYER' || w === 'BANKER')
                nonTieWinners.push(w);
        }
        if (nonTieWinners.length === 0) {
            return success({
                dominant: 'NONE',
                consecutiveCount: 0,
                exhaustionRisk: 0,
                chopRate: 0,
                isChoppy: false,
                regime: 'NEUTRAL'
            });
        }
        const currentWinner = nonTieWinners[nonTieWinners.length - 1];
        let count = 0;
        for (let i = nonTieWinners.length - 1; i >= 0; i--) {
            if (nonTieWinners[i] === currentWinner)
                count++;
            else
                break;
        }
        const recent = nonTieWinners.slice(-this.CHOP_WINDOW);
        let alternations = 0;
        for (let i = 1; i < recent.length; i++) {
            if (recent[i] !== recent[i - 1])
                alternations++;
        }
        const transitions = recent.length - 1;
        const chopRate = transitions > 0 ? alternations / transitions : 0;
        const hasEnoughData = transitions >= this.MIN_TRANSITIONS;
        const pValue = hasEnoughData ? this.binomialTail(transitions, alternations) : 1;
        const isChoppy = hasEnoughData && pValue < this.CHOP_ALPHA;
        const exhaustionRisk = 1 - Math.pow(0.5, count);
        const regime = isChoppy ? 'CHOP' : (count >= 3 ? 'TREND' : 'NEUTRAL');
        return success({
            dominant: currentWinner,
            consecutiveCount: count,
            exhaustionRisk,
            chopRate,
            isChoppy,
            regime
        });
    }
}
