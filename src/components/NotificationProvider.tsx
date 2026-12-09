"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Info,
  Trash2,
  X,
  XCircle,
} from "lucide-react";

export type NotificationType = "success" | "error" | "warning" | "info";

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  category: string;
  timestamp: string;
  read: boolean;
}

interface ToastItem extends AppNotification {
  visible: boolean;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  notify: (input: {
    title: string;
    message: string;
    type?: NotificationType;
    category?: string;
  }) => void;
  markAllRead: () => void;
  clearAll: () => void;
}

const STORAGE_KEY = "binus_sports_notifications_v1";

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setNotifications(parsed.slice(0, 30));
          }
        }
      } catch {
        // ignore localStorage read errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((items: AppNotification[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 30)));
    } catch {
      // ignore localStorage write errors
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    ({
      title,
      message,
      type = "info",
      category = "System",
    }: {
      title: string;
      message: string;
      type?: NotificationType;
      category?: string;
    }) => {
      const id = `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: AppNotification = {
        id,
        title,
        message,
        type,
        category,
        timestamp: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        read: false,
      };

      setNotifications((prev) => {
        const next = [item, ...prev].slice(0, 30);
        persist(next);
        return next;
      });

      setToasts((prev) => [{ ...item, visible: true }, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [persist]
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      persist(next);
      return next;
    });
  }, [persist]);

  const clearAll = useCallback(() => {
    setNotifications([]);
    persist([]);
  }, [persist]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const iconForType = (type: NotificationType) => {
    if (type === "success")
      return <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />;
    if (type === "error")
      return <XCircle className="w-5 h-5 text-rose-600 shrink-0" />;
    if (type === "warning")
      return <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />;
    return <Info className="w-5 h-5 text-[#003B73] shrink-0" />;
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        drawerOpen,
        setDrawerOpen,
        notify,
        markAllRead,
        clearAll,
      }}
    >
      {children}

      {/* Floating Toast Stack */}
      <div
        aria-live="polite"
        className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 flex items-start gap-3 transition-all"
          >
            {iconForType(toast.type)}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {toast.title}
                </p>
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400 shrink-0">
                  {toast.category}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                {toast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Notification Log Drawer (Mock SMTP/WhatsApp Log Simulator) */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
            <div className="px-5 py-4 bg-[#003B73] text-white flex items-center justify-between border-b-2 border-[#F39C12]">
              <div className="flex items-center gap-2.5">
                <Bell className="w-5 h-5 text-[#F39C12]" />
                <div>
                  <h2 className="text-sm font-bold">
                    Log Notifikasi Sistem (Simulasi)
                  </h2>
                  <p className="text-[11px] text-blue-100">
                    Konfirmasi, Pembatalan & Pengingat No-Show
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Tutup panel notifikasi"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={markAllRead}
                className="font-semibold text-[#003B73] hover:underline cursor-pointer"
              >
                Tandai semua dibaca
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 font-medium cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bersihkan log</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {notifications.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <Bell className="w-9 h-9 mx-auto text-slate-300 mb-2" />
                  <p className="text-sm font-medium text-slate-700">
                    Belum ada log notifikasi
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Aktivitas reservasi, pembatalan, check-in, dan auto-cancel akan
                    tercatat di sini sebagai simulasi pengiriman email/WhatsApp.
                  </p>
                </div>
              ) : (
                notifications.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      item.read
                        ? "bg-white border-slate-200"
                        : "bg-sky-50/50 border-sky-200"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {iconForType(item.type)}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {item.title}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 shrink-0">
                            {item.timestamp}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {item.message}
                        </p>
                        <span className="inline-block mt-2 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {item.category}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications must be used inside NotificationProvider");
  }
  return ctx;
}
