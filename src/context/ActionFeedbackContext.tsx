import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';

interface ToastItem {
  id: number;
  type: 'success' | 'error';
  message: string;
}

interface ActiveTask {
  id: number;
  label: string;
}

interface ActionFeedbackContextValue {
  isBusy: boolean;
  activeLabel: string | null;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
  runWithFeedback: <T>(
    loadingLabel: string,
    successMessage: string | ((result: T) => string) | null,
    task: () => Promise<T>
  ) => Promise<T>;
}

const ActionFeedbackContext = createContext<ActionFeedbackContextValue | null>(null);

export const ActionFeedbackProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [tasks, setTasks] = useState<ActiveTask[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const seqRef = useRef(1);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = seqRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    const duration = type === 'error' ? 6500 : 4000;
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const notifySuccess = useCallback(
    (message: string) => {
      if (message.trim()) {
        pushToast('success', message);
      }
    },
    [pushToast]
  );

  const notifyError = useCallback(
    (message: string) => {
      pushToast('error', message.trim() || 'Terjadi kesalahan saat memproses permintaan.');
    },
    [pushToast]
  );

  const runWithFeedback = useCallback(
    async <T,>(
      loadingLabel: string,
      successMessage: string | ((result: T) => string) | null,
      task: () => Promise<T>
    ): Promise<T> => {
      const taskId = seqRef.current++;
      setTasks((prev) => [...prev, { id: taskId, label: loadingLabel }]);
      try {
        const result = await task();
        if (successMessage) {
          const msg =
            typeof successMessage === 'function' ? successMessage(result) : successMessage;
          if (msg.trim()) {
            pushToast('success', msg);
          }
        }
        return result;
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat memproses permintaan.';
        pushToast('error', msg);
        throw err;
      } finally {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
      }
    },
    [pushToast]
  );

  const activeLabel = tasks.length > 0 ? tasks[tasks.length - 1].label : null;

  return (
    <ActionFeedbackContext.Provider
      value={{
        isBusy: tasks.length > 0,
        activeLabel,
        notifySuccess,
        notifyError,
        runWithFeedback,
      }}
    >
      {children}

      {/* Top Indeterminate Progress Bar + Floating Status Pill */}
      {tasks.length > 0 && (
        <div className="no-print fixed inset-x-0 top-0 z-[9998] pointer-events-none">
          <div className="h-1 w-full bg-blue-100 overflow-hidden">
            <div className="h-full w-1/3 bg-blue-800 animate-[loading-bar_1.1s_ease-in-out_infinite]" />
          </div>
          <div className="flex justify-center mt-2.5 px-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-950/95 text-white text-xs font-medium shadow-lg border border-slate-800">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400 shrink-0" />
              <span>{activeLabel || 'Sedang memproses...'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Right Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="no-print fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs leading-relaxed ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-red-50 border-red-300 text-red-950'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 font-medium">{toast.message}</div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Tutup notifikasi"
                className="p-0.5 rounded hover:bg-black/5 text-slate-500 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </ActionFeedbackContext.Provider>
  );
};

export function useActionFeedback(): ActionFeedbackContextValue {
  const ctx = useContext(ActionFeedbackContext);
  if (!ctx) {
    throw new Error('useActionFeedback must be used within ActionFeedbackProvider');
  }
  return ctx;
}
