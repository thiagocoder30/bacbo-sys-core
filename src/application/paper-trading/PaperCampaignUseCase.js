export class PaperCampaignUseCase {
    balance;
    activeBet = null;
    constructor(initialBalance) {
        this.balance = initialBalance;
    }
    /**
     * @param payoutOdds odds do sinal que originou a aposta.
     *   PLAYER: 1.0 (1:1)
     *   BANKER: 0.95 (5% comissão)
     *   TIE: 25 (elite) ou 4 (global) — vem do LongTailTieEngine
     */
    placeBet(target, amount, payoutOdds) {
        if (amount <= 0 || amount > this.balance)
            return false;
        if (this.activeBet !== null)
            return false;
        this.balance -= amount;
        this.activeBet = { target, amount, payoutOdds };
        return true;
    }
    reconcileRound(winner) {
        if (!this.activeBet)
            return;
        const { target, amount, payoutOdds } = this.activeBet;
        if (target === winner) {
            // Retorna stake + lucro
            this.balance += amount * (payoutOdds + 1);
        }
        else if (winner === 'TIE' && (target === 'PLAYER' || target === 'BANKER')) {
            // Padrão Evolution Bac Bo: TIE faz push total em Player/Banker
            this.balance += amount;
        }
        this.activeBet = null;
    }
    getBalance() { return this.balance; }
    getActiveBet() { return this.activeBet; }
    hasActiveBet() { return this.activeBet !== null; }
    reset(initialBalance) {
        this.balance = initialBalance;
        this.activeBet = null;
    }
}
