import { InvalidEntityIdError } from '../errors/DomainError';
export class Round {
    id;
    playerSum;
    bankerSum;
    winner;
    timestamp;
    constructor(id, playerSum, bankerSum, timestamp) {
        if (!id || id.trim() === '')
            throw new InvalidEntityIdError();
        this.id = id;
        this.playerSum = playerSum;
        this.bankerSum = bankerSum;
        // nullish coalescing: 0 é timestamp válido (epoch)
        this.timestamp = timestamp ?? Date.now();
        const pVal = playerSum.getValue();
        const bVal = bankerSum.getValue();
        if (pVal > bVal)
            this.winner = 'PLAYER';
        else if (bVal > pVal)
            this.winner = 'BANKER';
        else
            this.winner = 'TIE';
    }
    static create(id, playerSum, bankerSum, timestamp) {
        return new Round(id, playerSum, bankerSum, timestamp);
    }
    getId() { return this.id; }
    getPlayerSum() { return this.playerSum; }
    getBankerSum() { return this.bankerSum; }
    getWinner() { return this.winner; }
    getTimestamp() { return this.timestamp; }
}
