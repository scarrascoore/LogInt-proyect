import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let vite;
let parser;
let runner;
let FunctionRegistry;
let invokeBuiltinFunction;
let ExecutionSignal;
let ReactConsoleIO;

before(async () => {
  vite = await createServer({
    configFile: "vite.config.ts",
    server: { middlewareMode: true },
    appType: "custom",
  });

  const parserModule = await vite.ssrLoadModule(
    "/src/infrastructure/execution/parser/LogIntLineParser.ts"
  );
  const runnerModule = await vite.ssrLoadModule(
    "/src/infrastructure/execution/LogIntProgramRunner.ts"
  );
  const registryModule = await vite.ssrLoadModule(
    "/src/infrastructure/execution/interpreter/FunctionRegistry.ts"
  );
  const builtinModule = await vite.ssrLoadModule(
    "/src/infrastructure/execution/interpreter/BuiltinFunctions.ts"
  );
  const signalModule = await vite.ssrLoadModule(
    "/src/shared/execution/ExecutionSignal.ts"
  );
  const consoleModule = await vite.ssrLoadModule(
    "/src/ui/runtime/ReactConsoleIO.ts"
  );

  parser = new parserModule.LogIntLineParser();
  runner = new runnerModule.LogIntProgramRunner();
  FunctionRegistry = registryModule.FunctionRegistry;
  invokeBuiltinFunction = builtinModule.invokeBuiltinFunction;
  ExecutionSignal = signalModule.ExecutionSignal;
  ReactConsoleIO = consoleModule.ReactConsoleIO;
});

after(async () => {
  await vite?.close();
});

test("FUN02-01: legacy program has no subprograms", () => {
  const program = parser.parse(
    "Algoritmo Principal\nEscribir \"ok\"\nFinAlgoritmo"
  );

  assert.equal(program.name, "Principal");
  assert.deepEqual(program.subprograms, []);
});

test("FUN02-02: parses an empty-parameter subprogram before the main program", () => {
  const program = parser.parse(
    "SubProceso Saludar()\nFinSubProceso\nAlgoritmo Principal\nFinAlgoritmo"
  );

  assert.deepEqual(program.subprograms[0], {
    type: "subprogram",
    name: "Saludar",
    parameters: [],
    returnVariable: null,
    body: [],
    line: 1,
  });
});

test("FUN02-03: parses case-insensitive subprogram terminators after the main program", () => {
  const program = parser.parse(
    "Algoritmo Principal\nFinAlgoritmo\nsUbPrOcEsO Aviso()\neScRiBiR \"x\"\nfInSuBpRoCeSo"
  );

  assert.equal(program.subprograms[0].name, "Aviso");
  assert.equal(program.subprograms[0].line, 3);
  assert.equal(program.subprograms[0].body[0].line, 4);
});

test("FUN02-04: parses multiple by-value parameters and nested statements", () => {
  const program = parser.parse(
    [
      "SubProceso Saludar(nombre, curso)",
      "Si Verdadero Entonces",
      "Escribir \"Hola \", nombre, \" - \", curso",
      "FinSi",
      "FinSubProceso",
      "Algoritmo Principal",
      "Escribir \"principal\"",
      "FinAlgoritmo",
    ].join("\n")
  );

  assert.deepEqual(program.subprograms[0].parameters, [
    { name: "nombre", passingMode: "value" },
    { name: "curso", passingMode: "value" },
  ]);
  assert.equal(program.subprograms[0].body[0].type, "if");
  assert.equal(program.subprograms[0].body[0].line, 2);
});

test("FUN02-05: rejects empty, invalid, duplicate, and trailing-comma parameters with line", () => {
  for (const parameters of ["nombre,,curso", "nombre,", "1nombre", "x, X"]) {
    assert.throws(
      () =>
        parser.parse(
          `SubProceso Saludar(${parameters})\nFinSubProceso\nAlgoritmo P\nFinAlgoritmo`
        ),
      /\[Línea 1\]/
    );
  }
});

test("FUN02-06: rejects missing and mismatched subprogram terminators", () => {
  assert.throws(
    () =>
      parser.parse(
        "SubProceso A()\nEscribir \"x\"\nAlgoritmo Principal\nFinAlgoritmo"
      ),
    /\[Línea 3\].*deben estar en el nivel principal/
  );
  assert.throws(
    () =>
      parser.parse(
        "SubProceso A()\nEscribir \"x\"\nFinFuncion\nAlgoritmo Principal\nFinAlgoritmo"
      ),
    /\[Línea 3\].*no corresponde/
  );
});

test("FUN02-07: rejects nested declarations and a second main program", () => {
  assert.throws(
    () =>
      parser.parse(
        "Algoritmo Principal\nSubProceso Interno()\nFinSubProceso\nFinAlgoritmo"
      ),
    /\[Línea 2\]/
  );
  assert.throws(
    () =>
      parser.parse(
        "Algoritmo Primero\nFinAlgoritmo\nProceso Segundo\nFinProceso"
      ),
    /\[Línea 3\].*Solo se permite un programa principal/
  );
  assert.throws(
    () => parser.parse("SubProceso Solo()\nFinSubProceso"),
    /programa principal/
  );
});

test("FUN02-08: unused declarations do not block the main program", async () => {
  const output = await runProgram(
    "SubProceso A()\nEscribir \"no ejecutar\"\nFinSubProceso\nAlgoritmo Principal\nEscribir \"principal\"\nFinAlgoritmo"
  );

  assert.deepEqual(successLines(output), ["principal"]);
  assert.equal(errorLines(output).length, 0);
});

test("FUN03-01: parses a function with a return variable and parameters", () => {
  const program = parser.parse(
    "Funcion resultado <- Sumar(a, b)\nresultado <- a + b\nFinFuncion\nAlgoritmo Principal\nFinAlgoritmo"
  );

  assert.equal(program.subprograms[0].name, "Sumar");
  assert.equal(program.subprograms[0].returnVariable, "resultado");
  assert.equal(program.subprograms[0].parameters.length, 2);
  assert.equal(program.subprograms[0].body[0].type, "assign");
});

test("FUN03-02: parses a return-bearing SubProceso into the common model", () => {
  const program = parser.parse(
    "SubProceso r <- Doble(n)\nr <- n * 2\nFinSubProceso\nAlgoritmo Principal\nFinAlgoritmo"
  );

  assert.equal(program.subprograms[0].type, "subprogram");
  assert.equal(program.subprograms[0].returnVariable, "r");
  assert.equal(program.subprograms[0].name, "Doble");
  assert.equal(program.subprograms[0].parameters[0].name, "n");
});

test("FUN03-03: accepts no-parameter and no-return Funcion declarations", () => {
  const program = parser.parse(
    "Funcion Saludar()\nEscribir \"hola\"\nFinFuncion\nAlgoritmo Principal\nFinAlgoritmo"
  );

  assert.equal(program.subprograms[0].name, "Saludar");
  assert.equal(program.subprograms[0].returnVariable, null);
  assert.deepEqual(program.subprograms[0].parameters, []);
});

test("FUN03-04: preserves mixed declaration order and absolute lines around the main", () => {
  const program = parser.parse(
    [
      "SubProceso Primero()",
      "FinSubProceso",
      "Algoritmo Principal",
      "FinAlgoritmo",
      "Funcion total <- Sumar(a, b)",
      "total <- a + b",
      "FinFuncion",
    ].join("\n")
  );

  assert.deepEqual(
    program.subprograms.map(({ name, line, returnVariable }) => ({
      name,
      line,
      returnVariable,
    })),
    [
      { name: "Primero", line: 1, returnVariable: null },
      { name: "Sumar", line: 5, returnVariable: "total" },
    ]
  );
});

test("FUN03-05: rejects malformed returns, invalid names, and return/parameter collisions", () => {
  const invalidHeaders = [
    "Funcion <- Sumar()",
    "Funcion retorno malo()",
    "Funcion retorno <- 1Sumar()",
    "Funcion total <- Sumar(total)",
    "SubProceso retorno <- Operar(retorno)",
  ];

  for (const header of invalidHeaders) {
    assert.throws(
      () =>
        parser.parse(
          `${header}\nFinFuncion\nAlgoritmo Principal\nFinAlgoritmo`
        ),
      /\[Línea 1\]/
    );
  }
});

test("FUN03-06: rejects a closing token from a different declaration family", () => {
  assert.throws(
    () =>
      parser.parse(
        "Funcion Saludar()\nFinSubProceso\nAlgoritmo Principal\nFinAlgoritmo"
      ),
    /\[Línea 2\].*no corresponde/
  );
});

test("FUN03-07: uninvoked returning declarations preserve normal main execution", async () => {
  const output = await runProgram(
    "Funcion total <- Sumar(a, b)\ntotal <- a + b\nFinFuncion\nAlgoritmo Principal\nEscribir \"principal\"\nFinAlgoritmo"
  );

  assert.deepEqual(successLines(output), ["principal"]);
  assert.equal(errorLines(output).length, 0);
});

test("FUN04-01: an empty registry supports programs without declarations", () => {
  const registry = new FunctionRegistry();

  assert.equal(registry.size, 0);
  assert.equal(registry.has("NoExiste"), false);
  assert.equal(registry.get("NoExiste"), undefined);
});

test("FUN04-02: register, has, and get resolve names case-insensitively", () => {
  const registry = new FunctionRegistry();
  const declaration = makeSubprogram("Saludar", 4);

  registry.register(declaration);

  assert.equal(registry.has("SALUDAR"), true);
  assert.equal(registry.get("saludar"), declaration);
});

test("FUN04-03: declarations before and after the main are registered together", () => {
  const program = parser.parse(
    [
      "SubProceso Primero()",
      "FinSubProceso",
      "Algoritmo Principal",
      "FinAlgoritmo",
      "SubProceso Segundo()",
      "FinSubProceso",
    ].join("\n")
  );
  const registry = new FunctionRegistry(program.subprograms);

  assert.equal(registry.size, 2);
  assert.equal(registry.has("primero"), true);
  assert.equal(registry.has("SEGUNDO"), true);
});

test("FUN04-04: duplicate names differing only by case report both declaration lines", () => {
  assert.throws(
    () =>
      new FunctionRegistry([
        makeSubprogram("Saludar", 2),
        makeSubprogram("saludar", 8),
      ]),
    /\[Línea 8\].*duplicado.*línea 2/
  );
});

test("FUN04-05: builtin names cannot be registered as subprograms", () => {
  assert.throws(
    () => new FunctionRegistry([makeSubprogram("Longitud", 3)]),
    /\[Línea 3\].*función incorporada/
  );
});

test("FUN04-06: reserved words are rejected and missing lookups stay undefined", () => {
  assert.throws(
    () => new FunctionRegistry([makeSubprogram("Si", 6)]),
    /\[Línea 6\].*palabra reservada/
  );

  const registry = new FunctionRegistry();
  assert.equal(registry.get("Missing"), undefined);
});

test("FUN04-07: separate registries do not share declarations", () => {
  const first = new FunctionRegistry([makeSubprogram("Primero", 1)]);
  const second = new FunctionRegistry([makeSubprogram("Segundo", 1)]);

  assert.equal(first.has("Primero"), true);
  assert.equal(first.has("Segundo"), false);
  assert.equal(second.has("Segundo"), true);
  assert.equal(second.has("Primero"), false);
});

test("FUN04-08: builtin functions still resolve and execute with prior behavior", () => {
  assert.equal(
    invokeBuiltinFunction("Longitud", ["hola"]),
    4
  );
  assert.equal(
    invokeBuiltinFunction("Mayusculas", ["hola"]),
    "HOLA"
  );
});

function makeSubprogram(name, line) {
  return {
    type: "subprogram",
    name,
    parameters: [],
    returnVariable: null,
    body: [],
    line,
  };
}

test("FUN05-01: no-argument calls execute consecutively and resolve case-insensitively", async () => {
  const output = await runProgram(
    [
      "SubProceso Saludar()",
      "Escribir \"Hola desde el subproceso\"",
      "FinSubProceso",
      "Algoritmo Principal",
      "saludar()",
      "SALUDAR()",
      "Escribir \"Fin del principal\"",
      "FinAlgoritmo",
    ].join("\n")
  );

  assert.deepEqual(successLines(output), [
    "Hola desde el subproceso",
    "Hola desde el subproceso",
    "Fin del principal",
  ]);
  assert.equal(errorLines(output).length, 0);
});

test("FUN05-02: each invocation has isolated local variables, arrays, and matrices", async () => {
  const output = await runProgram(
    [
      "Algoritmo Principal",
      "Definir contador Como Entero",
      "contador <- 100",
      "Dimension datos[2]",
      "Dimension matriz[2,2]",
      "datos[1] <- 99",
      "matriz[1,2] <- 88",
      "Incrementar()",
      "Incrementar()",
      "Escribir \"Principal: \", contador, \",\", datos[1], \",\", matriz[1,2]",
      "FinAlgoritmo",
      "SubProceso Incrementar()",
      "Definir contador Como Entero",
      "contador <- 1",
      "contador <- contador + 1",
      "Dimension datos[2]",
      "datos[1] <- 5",
      "Dimension matriz[2,2]",
      "matriz[1,2] <- 6",
      "Escribir \"Local: \", contador, \",\", datos[1], \",\", matriz[1,2]",
      "FinSubProceso",
    ].join("\n")
  );

  assert.deepEqual(successLines(output), [
    "Local: 2,5,6",
    "Local: 2,5,6",
    "Principal: 100,99,88",
  ]);
  assert.equal(errorLines(output).length, 0);
});

test("FUN05-03: a subprogram can call a later declaration", async () => {
  const output = await runProgram(
    [
      "SubProceso Primero()",
      "Si Verdadero Entonces",
      "SEGUNDO()",
      "FinSi",
      "FinSubProceso",
      "Algoritmo Principal",
      "primero()",
      "FinAlgoritmo",
      "SubProceso Segundo()",
      "Escribir \"Llamada anidada correcta\"",
      "FinSubProceso",
    ].join("\n")
  );

  assert.deepEqual(successLines(output), ["Llamada anidada correcta"]);
  assert.equal(errorLines(output).length, 0);
});

test("FUN05-04: calls parse nested argument lists and reject malformed lists", () => {
  const program = parser.parse(
    [
      "Algoritmo Principal",
      "Procesar(\"a,b\", Sumar(1, 2), datos[fila, columna])",
      "FinAlgoritmo",
    ].join("\n")
  );

  assert.deepEqual(program.body[0], {
    type: "call",
    name: "Procesar",
    args: ['"a,b"', "Sumar(1, 2)", "datos[fila, columna]"],
    line: 2,
  });

  for (const invalid of ["Llamar(,1)", "Llamar(1,)", "Llamar(1,,2)", "Llamar(1", "Llamar() extra"]) {
    assert.throws(
      () =>
        parser.parse(
          `Algoritmo Principal\n${invalid}\nFinAlgoritmo`
        ),
      /\[Línea 2\]/
    );
  }
});

test("FUN05-05: unknown calls fail once at the invocation line", async () => {
  const output = await runProgram(
    "Algoritmo Principal\nNoExiste()\nFinAlgoritmo"
  );

  assert.match(errorLines(output)[0], /\[Línea 2\].*no está declarado/);
  assert.equal(errorLines(output).length, 1);
  assert.equal(successLines(output).includes("Ejecución finalizada con éxito."), false);
});

test("FUN05-06: declarations with parameters or returns and calls with arguments are not executed", async () => {
  const parameterized = await runProgram(
    [
      "SubProceso Saludar(nombre)",
      "Escribir \"no ejecutar\"",
      "FinSubProceso",
      "Algoritmo Principal",
      "Saludar(NoExiste())",
      "FinAlgoritmo",
    ].join("\n")
  );
  const missingArgument = await runProgram(
    [
      "SubProceso Saludar(nombre)",
      "Escribir \"no ejecutar\"",
      "FinSubProceso",
      "Algoritmo Principal",
      "Saludar()",
      "FinAlgoritmo",
    ].join("\n")
  );
  const returned = await runProgram(
    [
      "Funcion total <- Sumar()",
      "Escribir \"no ejecutar\"",
      "FinFuncion",
      "Algoritmo Principal",
      "Sumar()",
      "FinAlgoritmo",
    ].join("\n")
  );

  assert.match(errorLines(parameterized)[0], /argumentos todavía no está disponible/);
  assert.equal(successLines(parameterized).includes("no ejecutar"), false);
  assert.match(errorLines(missingArgument)[0], /requiere parámetros/);
  assert.equal(successLines(missingArgument).includes("no ejecutar"), false);
  assert.match(errorLines(returned)[0], /valor de retorno.*todavía no soportado/);
  assert.equal(successLines(returned).includes("no ejecutar"), false);
});

test("FUN05-12: declarations without calls remain inert and registries are per run", async () => {
  const first = await runProgram(
    [
      "SubProceso SoloUno(nombre)",
      "Escribir \"no ejecutar\"",
      "FinSubProceso",
      "Funcion valor <- Pendiente()",
      "Escribir \"tampoco ejecutar\"",
      "FinFuncion",
      "Algoritmo Principal",
      "Escribir \"primera ejecución\"",
      "FinAlgoritmo",
    ].join("\n")
  );
  const second = await runProgram(
    "Algoritmo Principal\nSoloUno()\nFinAlgoritmo"
  );

  assert.deepEqual(successLines(first), ["primera ejecución"]);
  assert.match(errorLines(second)[0], /no está declarado/);
});

test("FUN05-07: own functions in expressions fail explicitly while builtins still work", async () => {
  const ownFunction = await runProgram(
    [
      "Funcion total <- Sumar()",
      "total <- 1",
      "FinFuncion",
      "Algoritmo Principal",
      "Escribir Sumar()",
      "FinAlgoritmo",
    ].join("\n")
  );
  const builtin = await runProgram(
    "Algoritmo Principal\nEscribir Longitud(\"hola\")\nFinAlgoritmo"
  );

  assert.match(errorLines(ownFunction)[0], /\[Línea 5\].*función propia.*todavía no está disponible/);
  assert.deepEqual(successLines(builtin), ["4"]);
});

test("FUN05-08: direct and indirect recursion are rejected without stack overflow", async () => {
  for (const source of [
    [
      "SubProceso A()",
      "A()",
      "FinSubProceso",
      "Algoritmo Principal",
      "A()",
      "FinAlgoritmo",
    ].join("\n"),
    [
      "SubProceso A()",
      "B()",
      "FinSubProceso",
      "SubProceso B()",
      "A()",
      "FinSubProceso",
      "Algoritmo Principal",
      "A()",
      "FinAlgoritmo",
    ].join("\n"),
  ]) {
    const output = await runProgram(source);

    assert.match(errorLines(output)[0], /recursiva/);
    assert.equal(errorLines(output).length, 1);
    assert.equal(successLines(output).includes("Ejecución finalizada con éxito."), false);
  }
});

test("FUN05-09: runtime errors inside a subprogram preserve the body line", async () => {
  const output = await runProgram(
    [
      "SubProceso Fallar()",
      "Definir numero Como Entero",
      "numero <- \"texto\"",
      "FinSubProceso",
      "Algoritmo Principal",
      "Fallar()",
      "FinAlgoritmo",
    ].join("\n")
  );

  assert.match(errorLines(output)[0], /\[Línea 3\]/);
  assert.equal(errorLines(output).length, 1);
  assert.equal(successLines(output).includes("Ejecución finalizada con éxito."), false);
});

test("FUN05-10: input inside a subprogram works and stops cleanly", async () => {
  const source = [
    "SubProceso SolicitarNombre()",
    "Definir nombre Como Cadena",
    "Escribir \"Ingrese su nombre:\"",
    "Leer nombre",
    "Escribir \"Hola \", nombre",
    "FinSubProceso",
    "Algoritmo Principal",
    "SolicitarNombre()",
    "Escribir \"Fin\"",
    "FinAlgoritmo",
  ].join("\n");
  const output = [];
  const normalIO = {
    print: (text, kind) => output.push({ text, kind }),
    requestInput: async () => "Shelvy",
  };

  await runner.run(source, normalIO);
  assert.deepEqual(successLines(output), ["Ingrese su nombre:", "Hola Shelvy", "Fin"]);

  const cancelledOutput = [];
  const signal = new ExecutionSignal();
  const io = new ReactConsoleIO({
    appendLines: (lines) => cancelledOutput.push(...lines),
    setPendingVariable: () => {},
    shouldAcceptIO: () => true,
  });
  const execution = runner.run(source, io, signal);
  await new Promise((resolve) => setTimeout(resolve, 10));
  signal.cancel();
  io.stop();
  await execution;

  assert.equal(successLines(cancelledOutput).includes("Hola Shelvy"), false);
  assert.equal(successLines(cancelledOutput).includes("Fin"), false);
  assert.equal(successLines(cancelledOutput).includes("Ejecución finalizada con éxito."), false);
  assert.equal(errorLines(cancelledOutput).length, 0);
});

test("FUN05-11: scheduled cancellation interrupts a loop inside a subprogram", async () => {
  const output = [];
  const signal = new ExecutionSignal();
  let cancellationRan = false;
  const source = [
    "SubProceso Trabajar()",
    "Definir i, j, contador Como Entero",
    "contador <- 0",
    "Para i <- 1 Hasta 1000 Hacer",
    "Para j <- 1 Hasta 1000 Hacer",
    "contador <- contador + 1",
    "FinPara",
    "FinPara",
    "Escribir contador",
    "FinSubProceso",
    "Algoritmo Principal",
    "Trabajar()",
    "FinAlgoritmo",
  ].join("\n");
  const cancellation = setTimeout(() => {
    cancellationRan = true;
    signal.cancel();
  }, 30);

  await runner.run(
    source,
    {
      print: (text, kind) => output.push({ text, kind }),
      requestInput: async () => "",
    },
    signal
  );
  clearTimeout(cancellation);

  assert.equal(cancellationRan, true);
  assert.equal(successLines(output).includes("1000000"), false);
  assert.equal(successLines(output).includes("Ejecución finalizada con éxito."), false);
  assert.equal(errorLines(output).length, 0);
});

async function runProgram(source, options = {}) {
  const output = [];
  await runner.run(
    source,
    {
      print: (text, kind) => output.push({ text, kind }),
      requestInput: options.requestInput ?? (async () => ""),
    },
    options.signal
  );
  return output;
}

function successLines(output) {
  return output
    .filter(({ kind }) => kind === "success")
    .map(({ text }) => text);
}

function errorLines(output) {
  return output
    .filter(({ kind }) => kind === "error")
    .map(({ text }) => text);
}
