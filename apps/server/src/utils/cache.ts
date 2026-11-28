interface Entry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Cache memoire borne avec TTL court pour eviter les requetes MongoDB redondantes
 * dans les middlewares (session, adhesion, abonnement). Desactive en mode test.
 */
export class TtlCache<T> {
  private readonly store = new Map<string, Entry<T>>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxSize = 2000,
  ) {}

  get(key: string): T | undefined {
    if (process.env.NODE_ENV === "test") return undefined;
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key: string, value: T, customTtlMs?: number): void {
    if (process.env.NODE_ENV === "test") return;
    if (this.store.size >= this.maxSize) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, { value, expiresAt: Date.now() + (customTtlMs ?? this.ttlMs) });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  deletePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) this.store.delete(key);
    }
  }

  deleteWhere(predicate: (key: string, value: T) => boolean): void {
    for (const [key, entry] of this.store.entries()) {
      if (predicate(key, entry.value)) this.store.delete(key);
    }
  }

  clear(): void {
    this.store.clear();
  }
}
