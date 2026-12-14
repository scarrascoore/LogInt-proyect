import type { ExecutionSignal } from "./ExecutionSignal";

export class ExecutionScheduler {
  private readonly budgetMilliseconds: number;
  private elapsedMilliseconds = 0;
  private startedAt = 0;

  constructor(budgetMilliseconds = 8) {
    this.budgetMilliseconds = budgetMilliseconds;
  }

  start(): void {
    this.startedAt = performance.now();
    this.elapsedMilliseconds = 0;
  }

  async checkpoint(signal?: ExecutionSignal): Promise<void> {
    signal?.throwIfCancelled();

    const now = performance.now();

    if (this.startedAt === 0) {
      this.startedAt = now;
    }

    this.elapsedMilliseconds += now - this.startedAt;
    this.startedAt = now;

    if (this.elapsedMilliseconds < this.budgetMilliseconds) {
      return;
    }

    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });

    signal?.throwIfCancelled();
    this.elapsedMilliseconds = 0;
  }
}
