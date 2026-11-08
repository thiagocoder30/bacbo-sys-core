export class RingBuffer<T> {
  private readonly buffer: (T | undefined)[];
  private readonly capacity: number;
  private head: number = 0;
  private tail: number = 0;
  private size: number = 0;

  constructor(capacity: number) {
    if (capacity <= 0) throw new Error("Capacidade do RingBuffer deve ser maior que zero.");
    this.capacity = capacity;
    this.buffer = new Array<T | undefined>(capacity);
  }

  public push(item: T): void {
    this.buffer[this.tail] = item;
    this.tail = (this.tail + 1) % this.capacity;
    if (this.size === this.capacity) {
      this.head = (this.head + 1) % this.capacity;
    } else {
      this.size++;
    }
  }

  // O(1) Real: Recua o ponteiro tail sem realocar arrays na RAM
  public pop(): T | undefined {
    if (this.size === 0) return undefined;
    this.tail = (this.tail - 1 + this.capacity) % this.capacity;
    const item = this.buffer[this.tail];
    this.buffer[this.tail] = undefined;
    this.size--;
    return item;
  }

  public toArray(): T[] {
    const result: T[] = new Array<T>(this.size);
    for (let i = 0; i < this.size; i++) {
      const index = (this.head + i) % this.capacity;
      result[i] = this.buffer[index] as T;
    }
    return result;
  }

  public clear(): void {
    this.buffer.fill(undefined);
    this.head = 0;
    this.tail = 0;
    this.size = 0;
  }

  public getSize(): number { return this.size; }
  public getCapacity(): number { return this.capacity; }
}
