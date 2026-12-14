import type { SubprogramNode } from "../../../domain/ast/AstNodes";
import { isReservedLogIntName } from "../../../domain/models/LogIntReservedWords";
import { lineError } from "../../../shared/errors/logintErrors";
import { isBuiltinFunctionName } from "./BuiltinFunctions";

export class FunctionRegistry {
  private readonly declarations = new Map<string, SubprogramNode>();

  constructor(subprograms: readonly SubprogramNode[] = []) {
    for (const subprogram of subprograms) {
      this.register(subprogram);
    }
  }

  get size(): number {
    return this.declarations.size;
  }

  register(subprogram: SubprogramNode): void {
    const normalizedName = normalizeSubprogramName(subprogram.name);
    const previous = this.declarations.get(normalizedName);

    if (previous) {
      throw lineError(
        subprogram.line,
        `El subprograma "${subprogram.name}" está duplicado; la primera declaración está en la línea ${previous.line}.`
      );
    }

    if (isBuiltinFunctionName(subprogram.name)) {
      throw lineError(
        subprogram.line,
        `El nombre "${subprogram.name}" colisiona con una función incorporada.`
      );
    }

    if (isReservedLogIntName(subprogram.name)) {
      throw lineError(
        subprogram.line,
        `El nombre "${subprogram.name}" es una palabra reservada del lenguaje.`
      );
    }

    this.declarations.set(normalizedName, subprogram);
  }

  has(name: string): boolean {
    return this.declarations.has(normalizeSubprogramName(name));
  }

  get(name: string): SubprogramNode | undefined {
    return this.declarations.get(normalizeSubprogramName(name));
  }
}

function normalizeSubprogramName(name: string): string {
  return name.toLowerCase();
}
