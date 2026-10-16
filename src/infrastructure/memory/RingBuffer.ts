export class RingBuffer<T> {
  private readonly buffer: (T | null)[];
  private readonly capacity: number;
  private head: number = 0;
  private size: number = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    // Pré-aloca a memória para evitar picos de Garbage Collection
    this.buffer = new Array(capacity).fill(null);
  }

  // O(1): Inserção sem realocação de memória
  public push(item: T): void {
    this.buffer[this.head] = item;
    this.head = (this.head + 1) % this.capacity;
    if (this.size < this.capacity) {
      this.size++;
    }
  }

  // O(1): Acesso direto mapeando o índice lógico para o índice físico
  public get(index: number): T | null {
    if (index < 0 || index >= this.size) return null;
    
    // O índice 0 lógico é o elemento mais antigo
    const actualIndex = (this.capacity + this.head - this.size + index) % this.capacity;
    return this.buffer[actualIndex];
  }

  // O(n) estritamente limitado à capacidade máxima (ex: max 200 itens)
  // Retorna do mais antigo para o mais recente (Cronológico)
  public toArray(): T[] {
    const result: T[] = new Array(this.size);
    for (let i = 0; i < this.size; i++) {
      result[i] = this.get(i) as T;
    }
    return result;
  }

  public getCapacity(): number {
    return this.capacity;
  }

  public getSize(): number {
    return this.size;
  }

  public isFull(): boolean {
    return this.size === this.capacity;
  }

  // Zera o buffer logicamente. Não apagamos o array para não instigar o GC.
  // Os objetos antigos serão sobrescritos nos próximos 'pushes'.
  public clear(): void {
    this.head = 0;
    this.size = 0;
  }
}
