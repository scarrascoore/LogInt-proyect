import type { ProgramIOPort } from "../../application/ports/ProgramIOPort";
import type { ConsoleLine, ConsoleLineKind } from "../../domain/models/ConsoleLine";

interface ReactConsoleIOOptions {
  appendLines: (lines: ConsoleLine[]) => void;
  setPendingVariable: (variableName: string | null) => void;
  shouldAcceptIO: () => boolean;
}

export class ReactConsoleIO implements ProgramIOPort {
  private pendingResolver: ((value: string) => void) | null = null;
  private pendingVariable: string | null = null;
  private readonly lineBuffer: ConsoleLine[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  private readonly options: ReactConsoleIOOptions;

  constructor(options: ReactConsoleIOOptions) {
    this.options = options;
  }

  print(text: string, kind: ConsoleLineKind = "info"): void {
    if (this.stopped || !this.options.shouldAcceptIO()) {
      return;
    }

    this.lineBuffer.push({
      id: crypto.randomUUID(),
      text,
      kind,
      timestamp: new Date().toLocaleTimeString("es-PE", {
        hour12: false,
      }),
    });

    if (this.lineBuffer.length >= 50) {
      this.flush();
      return;
    }

    if (this.flushTimer === null) {
      this.flushTimer = setTimeout(() => {
        this.flushTimer = null;
        this.flush();
      }, 16);
    }
  }

  flush(): void {
    if (this.flushTimer !== null) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    if (
      this.stopped ||
      this.lineBuffer.length === 0 ||
      !this.options.shouldAcceptIO()
    ) {
      this.lineBuffer.length = 0;
      return;
    }

    const lines = this.lineBuffer.splice(0);
    this.options.appendLines(lines);
  }

  async requestInput(variableName: string): Promise<string> {
    if (this.stopped || !this.options.shouldAcceptIO()) {
      return "";
    }

    this.flush();

    this.pendingVariable = variableName;
    this.options.setPendingVariable(variableName);

    return new Promise<string>((resolve) => {
      this.pendingResolver = resolve;
    });
  }

  submitInput(value: string): void {
    if (this.stopped || !this.pendingResolver || !this.pendingVariable) {
      return;
    }

    if (this.options.shouldAcceptIO()) {
      this.print(`> ${value}`, "info");
      this.flush();
    }

    const resolve = this.pendingResolver;

    this.pendingResolver = null;
    this.pendingVariable = null;
    this.options.setPendingVariable(null);

    resolve(value);
  }

  stop(): void {
    this.flush();
    this.stopped = true;

    if (this.pendingResolver) {
      const resolve = this.pendingResolver;
      this.pendingResolver = null;
      this.pendingVariable = null;
      this.options.setPendingVariable(null);
      resolve("");
    } else {
      this.options.setPendingVariable(null);
    }
  }

  isWaitingForInput(): boolean {
    return this.pendingResolver !== null;
  }
}