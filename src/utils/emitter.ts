/** 极简订阅器。不引 EventEmitter：只需要类型安全的一对多回调。 */
export class Emitter<T> {
  private listeners = new Set<(value: T) => void>()

  subscribe(listener: (value: T) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  emit(value: T): void {
    // 复制一份再遍历：回调里可能会取消订阅，直接遍历 Set 会漏发
    for (const listener of Array.from(this.listeners)) {
      listener(value)
    }
  }

  clear(): void {
    this.listeners.clear()
  }
}
