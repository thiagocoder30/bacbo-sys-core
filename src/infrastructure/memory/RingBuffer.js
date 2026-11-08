export class RingBuffer {
    buffer;
    capacity;
    head = 0;
    tail = 0;
    size = 0;
    constructor(capacity) {
        if (capacity <= 0)
            throw new Error("Capacidade do RingBuffer deve ser maior que zero.");
        this.capacity = capacity;
        this.buffer = new Array(capacity);
    }
    push(item) {
        this.buffer[this.tail] = item;
        this.tail = (this.tail + 1) % this.capacity;
        if (this.size === this.capacity) {
            this.head = (this.head + 1) % this.capacity;
        }
        else {
            this.size++;
        }
    }
    // O(1) Real: Recua o ponteiro tail sem realocar arrays na RAM
    pop() {
        if (this.size === 0)
            return undefined;
        this.tail = (this.tail - 1 + this.capacity) % this.capacity;
        const item = this.buffer[this.tail];
        this.buffer[this.tail] = undefined;
        this.size--;
        return item;
    }
    toArray() {
        const result = new Array(this.size);
        for (let i = 0; i < this.size; i++) {
            const index = (this.head + i) % this.capacity;
            result[i] = this.buffer[index];
        }
        return result;
    }
    clear() {
        this.buffer.fill(undefined);
        this.head = 0;
        this.tail = 0;
        this.size = 0;
    }
    getSize() { return this.size; }
    getCapacity() { return this.capacity; }
}
