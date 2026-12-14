import { useCallback, useEffect, useRef } from "react";
import {
  loadEditorState,
  saveEditorState,
} from "../../shared/storage/editorPersistence";
import { extractProgramName } from "../../shared/utils/programMetadata";

interface EditorPersistenceResult {
  saveNow: (codeOverride?: string) => boolean;
  cancelPendingSave: () => void;
}

export function useEditorPersistence(
  code: string,
  debounceMilliseconds = 500
): EditorPersistenceResult {
  const latestCodeRef = useRef(code);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedSignatureRef = useRef<string | null>(null);

  const cancelPendingSave = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const saveNow = useCallback((codeOverride?: string): boolean => {
    const codeToSave = codeOverride ?? latestCodeRef.current;
    latestCodeRef.current = codeToSave;

    cancelPendingSave();

    const programName = extractProgramName(codeToSave);
    const signature = `${codeToSave}\0${programName}`;

    if (signature === lastSavedSignatureRef.current) {
      return true;
    }

    const saved = saveEditorState({
      code: codeToSave,
      programName,
    });

    if (saved) {
      lastSavedSignatureRef.current = signature;
    }

    return saved;
  }, [cancelPendingSave]);

  useEffect(() => {
    latestCodeRef.current = code;
    cancelPendingSave();

    if (lastSavedSignatureRef.current === null) {
      const restoredState = loadEditorState();
      const initialCode = restoredState?.code ?? code;
      lastSavedSignatureRef.current =
        `${initialCode}\0${extractProgramName(initialCode)}`;
    }

    const programName = extractProgramName(code);
    const signature = `${code}\0${programName}`;

    if (signature === lastSavedSignatureRef.current) {
      return;
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      saveNow(code);
    }, debounceMilliseconds);

    return cancelPendingSave;
  }, [code, debounceMilliseconds, cancelPendingSave, saveNow]);

  useEffect(() => {
    const handlePageHide = () => {
      saveNow();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        saveNow();
      }
    };

    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      cancelPendingSave();
    };
  }, [cancelPendingSave, saveNow]);

  return {
    saveNow,
    cancelPendingSave,
  };
}
