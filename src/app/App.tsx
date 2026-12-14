import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { RunProgramUseCase } from "../application/use-cases/RunProgramUseCase";
import type { ConsoleLine } from "../domain/models/ConsoleLine";
import { LogIntProgramRunner } from "../infrastructure/execution/LogIntProgramRunner";
import {
  loadEditorState,
} from "../shared/storage/editorPersistence";
import { extractProgramName } from "../shared/utils/programMetadata";
import { ExecutionSignal } from "../shared/execution/ExecutionSignal";
import { ConsolePane } from "../ui/components/ConsolePane";
import { EditorPane } from "../ui/components/EditorPane";
import { Topbar } from "../ui/components/Topbar";
import { ReactConsoleIO } from "../ui/runtime/ReactConsoleIO";
import { useEditorPersistence } from "../ui/hooks/useEditorPersistence";

// Programa mínimo usado al iniciar o crear una aplicación nueva.
// Se mantiene independiente de defaultProgram.ts, que es un ejemplo interactivo con entrada.
const initialCode = `Algoritmo MiPrimerPrograma
  Escribir "Hola mundo"
FinAlgoritmo`;

export default function App() {
  const [restoredState] = useState(loadEditorState);
  const [code, setCode] = useState(restoredState?.code ?? initialCode);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>(() => [
    {
      id: crypto.randomUUID(),
      text: restoredState
        ? `Se restauró el archivo local: ${restoredState.programName}`
        : 'LogInt listo. Presiona "Ejecutar".',
      kind: "info",
      timestamp: getCurrentTime(),
    },
  ]);
  const [pendingVariable, setPendingVariable] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [isRunning, setIsRunning] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const runCounterRef = useRef(0);
  const activeRunIdRef = useRef<number | null>(null);
  const currentIoRef = useRef<ReactConsoleIO | null>(null);
  const currentExecutionSignalRef = useRef<ExecutionSignal | null>(null);

  const runProgramUseCaseRef =
    useRef<RunProgramUseCase | null>(null);

  if (!runProgramUseCaseRef.current) {
    runProgramUseCaseRef.current = new RunProgramUseCase(
      new LogIntProgramRunner()
    );
  }

  const { saveNow: saveEditorNow, cancelPendingSave } =
    useEditorPersistence(code);

  const errorLine = useMemo(() => {
    for (let index = consoleLines.length - 1; index >= 0; index -= 1) {
      const line = consoleLines[index];

      if (line.kind === "error") {
        const match = line.text.match(/\[Línea\s+(\d+)\]/i);
        return match ? Number(match[1]) : null;
      }
    }

    return null;
  }, [consoleLines]);

  const handleRun = useCallback(async () => {
    if (isRunning) {
      return;
    }

    setConsoleLines([]);
    setInputValue("");
    setPendingVariable(null);
    setIsRunning(true);

    const runId = ++runCounterRef.current;
    activeRunIdRef.current = runId;

    const executionSignal = new ExecutionSignal();
    currentExecutionSignalRef.current = executionSignal;

    const io = new ReactConsoleIO({
      appendLines: (lines) => {
        if (activeRunIdRef.current !== runId) {
          return;
        }

        setConsoleLines((previous) => [...previous, ...lines]);
      },
      setPendingVariable: (value) => {
        if (activeRunIdRef.current !== runId) {
          return;
        }

        setPendingVariable(value);
      },
      shouldAcceptIO: () => activeRunIdRef.current === runId,
    });

    currentIoRef.current = io;

    try {
      await runProgramUseCaseRef.current?.execute(code, io, executionSignal);
    } finally {
      io.flush();

      if (activeRunIdRef.current === runId) {
        activeRunIdRef.current = null;
        currentIoRef.current = null;
        currentExecutionSignalRef.current = null;
        setPendingVariable(null);
        setIsRunning(false);
      }
    }
  }, [code, isRunning]);

  const handleStop = useCallback(() => {
    if (!isRunning) {
      return;
    }

    currentExecutionSignalRef.current?.cancel();
    currentExecutionSignalRef.current = null;

    currentIoRef.current?.stop();
    activeRunIdRef.current = null;
    currentIoRef.current = null;

    setPendingVariable(null);
    setInputValue("");
    setIsRunning(false);

    setConsoleLines((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        text: "Ejecución detenida por el usuario.",
        kind: "error",
        timestamp: getCurrentTime(),
      },
    ]);
  }, [isRunning]);

  const handleClearConsole = useCallback(() => {
    if (isRunning) {
      return;
    }

    setConsoleLines([]);
    setInputValue("");
    setPendingVariable(null);
  }, [isRunning]);

  const handleNewFile = useCallback(() => {
    if (isRunning) {
      return;
    }

    const newCode = `Algoritmo NuevoArchivo
  Escribir "Hola mundo"
FinAlgoritmo`;

    cancelPendingSave();
    setCode(newCode);
    saveEditorNow(newCode);

    setConsoleLines([
      {
        id: crypto.randomUUID(),
        text: "Nuevo archivo creado.",
        kind: "system",
        timestamp: getCurrentTime(),
      },
    ]);
    setInputValue("");
    setPendingVariable(null);
  }, [cancelPendingSave, isRunning, saveEditorNow]);

  const handleExportFile = useCallback(() => {
    if (isRunning) {
      return;
    }

    try {
      const programName = extractProgramName(code);
      const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);

      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${programName}.logint`;
      anchor.click();

      URL.revokeObjectURL(url);

      setConsoleLines((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          text: `Archivo exportado: ${programName}.logint`,
          kind: "system",
          timestamp: getCurrentTime(),
        },
      ]);
    } catch {
      setConsoleLines((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          text: "No se pudo exportar el archivo.",
          kind: "error",
          timestamp: getCurrentTime(),
        },
      ]);
    }
  }, [code, isRunning]);

  const handleImportFileClick = useCallback(() => {
    if (isRunning) {
      return;
    }

    fileInputRef.current?.click();
  }, [isRunning]);

  const handleImportFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];

      if (!file) {
        return;
      }

      try {
        const text = await file.text();

        cancelPendingSave();
        setCode(text);
        saveEditorNow(text);

        setConsoleLines((previous) => [
          ...previous,
          {
            id: crypto.randomUUID(),
            text: `Archivo importado: ${file.name}`,
            kind: "system",
            timestamp: getCurrentTime(),
          },
        ]);
      } catch {
        setConsoleLines((previous) => [
          ...previous,
          {
            id: crypto.randomUUID(),
            text: "No se pudo importar el archivo seleccionado.",
            kind: "error",
            timestamp: getCurrentTime(),
          },
        ]);
      } finally {
        event.target.value = "";
      }
    },
    [cancelPendingSave, saveEditorNow]
  );

  const handleSubmitInput = useCallback(() => {
    currentIoRef.current?.submitInput(inputValue);
    setInputValue("");
  }, [inputValue]);

  return (
    <div className="app-shell">
      <Topbar
        onRun={handleRun}
        onStop={handleStop}
        onClearConsole={handleClearConsole}
        onNewFile={handleNewFile}
        onImportFile={handleImportFileClick}
        onExportFile={handleExportFile}
        isRunning={isRunning}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".logint,.psc,.txt"
        style={{ display: "none" }}
        onChange={handleImportFileChange}
      />

      <main className="workspace">
        <EditorPane code={code} onChange={setCode} errorLine={errorLine} />
        <ConsolePane
          lines={consoleLines}
          pendingVariable={pendingVariable}
          inputValue={inputValue}
          onInputChange={setInputValue}
          onSubmitInput={handleSubmitInput}
        />
      </main>
    </div>
  );
}

function getCurrentTime(): string {
  return new Date().toLocaleTimeString("es-PE", {
    hour12: false,
  });
}