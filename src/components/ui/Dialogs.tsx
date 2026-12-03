"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, Info, X, XCircle } from "lucide-react";

export interface ConfirmOptions {
  title: string;
  message?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  /** "danger" cho thao tác xóa / không thể hoàn tác */
  tone?: "default" | "danger";
}

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface UiContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  toast: (message: string, type?: ToastType) => void;
}

const UiContext = createContext<UiContextValue | null>(null);

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((ok: boolean) => void) | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);

  const confirm = useCallback((options: ConfirmOptions) => {
    // Nếu đang mở 1 hộp thoại khác thì coi như hủy hộp thoại cũ
    resolverRef.current?.(false);
    setDialog(options);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const close = useCallback((ok: boolean) => {
    resolverRef.current?.(ok);
    resolverRef.current = null;
    setDialog(null);
  }, []);

  const toast = useCallback((message: string, type: ToastType = "info") => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === "error" ? 6000 : 3500);
  }, []);

  return (
    <UiContext.Provider value={{ confirm, toast }}>
      {children}
      {dialog && <ConfirmDialog options={dialog} onClose={close} />}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </UiContext.Provider>
  );
}

function ConfirmDialog({
  options,
  onClose,
}: {
  options: ConfirmOptions;
  onClose: (ok: boolean) => void;
}) {
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);
  const danger = options.tone === "danger";

  useEffect(() => {
    confirmBtnRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#102848]/55 backdrop-blur-sm flex items-center justify-center p-4 animate-[fadeIn_.15s_ease-out]"
      onClick={() => onClose(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DFF0F1] animate-[popIn_.18s_ease-out]"
      >
        <div className="flex items-start gap-4">
          <div
            className={`shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center ${
              danger ? "bg-red-50 text-red-600" : "bg-[#E6F7F8] text-[#36A6AA]"
            }`}
          >
            {danger ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <HelpCircle className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3
              id="confirm-title"
              className="text-base sm:text-lg font-extrabold text-[#102848]"
            >
              {options.title}
            </h3>
            {options.message && (
              <div className="mt-1.5 text-sm text-[#102848]/70 leading-relaxed">
                {options.message}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onClose(false)}
            className="px-4 py-2.5 rounded-xl border border-[#DFF0F1] bg-white hover:bg-[#F4FAFA] text-[#102848] text-sm font-bold transition cursor-pointer"
          >
            {options.cancelText || "Hủy"}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={() => onClose(true)}
            className={`px-4 py-2.5 rounded-xl text-white text-sm font-bold shadow-sm transition cursor-pointer ${
              danger
                ? "bg-red-600 hover:bg-red-700"
                : "bg-[#4DC0C4] hover:bg-[#36A6AA]"
            }`}
          >
            {options.confirmText || "Đồng ý"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed z-[110] bottom-4 left-1/2 -translate-x-1/2 sm:left-auto sm:right-4 sm:translate-x-0 flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`flex items-start gap-3 px-4 py-3 rounded-2xl shadow-xl border text-sm font-semibold animate-[popIn_.18s_ease-out] ${
            t.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : t.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-white border-[#DFF0F1] text-[#102848]"
          }`}
        >
          {t.type === "error" ? (
            <XCircle className="w-5 h-5 shrink-0" />
          ) : t.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <Info className="w-5 h-5 shrink-0 text-[#4DC0C4]" />
          )}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="opacity-50 hover:opacity-100 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi must be used inside UiProvider");
  return ctx;
}

export function errorMessage(err: unknown, fallback = "Đã có lỗi xảy ra."): string {
  return err instanceof Error && err.message ? err.message : fallback;
}
