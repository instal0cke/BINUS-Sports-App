"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  QrCode,
  RefreshCw,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useNotifications } from "@/components/NotificationProvider";
import { QrCodeViewer } from "@/components/QrCodeViewer";
import { ReservationStatusBadge } from "@/components/StatusBadge";
import { parseJsonSafe } from "@/lib/http";
import type { ReservationDTO } from "@/types/booking";

const FILTER_TABS = [
  { key: "ALL", label: "Semua" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "CHECKED_IN", label: "Checked In" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
  { key: "AUTO_CANCELLED", label: "Auto-Cancelled" },
];

export default function MyBookingsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { notify } = useNotifications();

  const [reservations, setReservations] = useState<ReservationDTO[]>([]);
  const [serverClock, setServerClock] = useState<{
    date: string;
    time: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [qrModalItem, setQrModalItem] = useState<ReservationDTO | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ReservationDTO | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  const fetchMyBookings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetch("/api/reservations/my", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const { data } = await parseJsonSafe<{
        reservations?: ReservationDTO[];
        serverDate?: string;
        serverTime?: string;
      }>(res);
      if (!res.ok || !data) return;
      setReservations(Array.isArray(data.reservations) ? data.reservations : []);
      if (data.serverDate && data.serverTime) {
        setServerClock({ date: data.serverDate, time: data.serverTime });
      }
    } catch (err) {
      console.error("Failed loading my bookings:", err);
    } finally {
      setLoading(false);
    }
  }, [user, router]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchMyBookings();
    });
    return () => {
      active = false;
    };
  }, [user, fetchMyBookings]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/reservations/${cancelTarget.id}/cancel`, {
        method: "POST",
      });
      const { data, errorText } = await parseJsonSafe<{ message?: string }>(res);
      if (!res.ok || !data) {
        const errMsg =
          data?.message || errorText || "Gagal membatalkan reservasi.";
        setActionError(errMsg);
        notify({
          title: "Pembatalan Ditolak",
          message: errMsg,
          type: "error",
          category: "Cancellation (BR #6)",
        });
        return;
      }

      notify({
        title: "Reservasi Dibatalkan",
        message: data.message || "Reservasi berhasil dibatalkan.",
        type: "info",
        category: "Cancellation (BR #7)",
      });
      setCancelTarget(null);
      await fetchMyBookings();
    } catch {
      setActionError("Kesalahan jaringan saat membatalkan reservasi.");
    } finally {
      setCancelling(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-500 text-sm">
        Memeriksa sesi pengguna...
      </div>
    );
  }

  const filtered =
    statusFilter === "ALL"
      ? reservations
      : reservations.filter((r) => r.status === statusFilter);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#003B73] tracking-tight">
            Reservasi Saya & Pembatalan
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Riwayat pemesanan untuk{" "}
            <strong className="text-slate-900">{user.fullName}</strong> (
            {user.nimOrNik} • {user.binusianCardId})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {serverClock && (
            <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 font-mono">
              {serverClock.date} {serverClock.time} UTC
            </div>
          )}
          <button
            type="button"
            onClick={fetchMyBookings}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#003B73] hover:bg-[#002850] text-white text-xs font-bold transition-colors"
          >
            + Booking Baru
          </Link>
        </div>
      </div>

      {/* BR #6 Rule Banner */}
      <div className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs text-sky-900 flex items-start gap-2.5">
        <Clock className="w-4 h-4 text-[#003B73] shrink-0 mt-0.5" />
        <span>
          <strong>Aturan Pembatalan Mandiri (BR #6 & BR #7):</strong>{" "}
          Reservasi berstatus <em>Confirmed</em> hanya dapat dibatalkan oleh
          pengguna <strong>sebelum jam mulai</strong>. Slot yang dibatalkan
          langsung terbuka kembali di jadwal real-time.
        </span>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_TABS.map((tab) => {
          const count =
            tab.key === "ALL"
              ? reservations.length
              : reservations.filter((r) => r.status === tab.key).length;
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                active
                  ? "bg-[#003B73] text-white border-[#003B73]"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Reservations List */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          Memuat data reservasi Anda...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            Tidak ada reservasi untuk filter ini.
          </p>
          <Link
            href="/"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-[#003B73] text-white text-xs font-bold"
          >
            Lihat Jadwal Tersedia
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono font-semibold text-slate-500">
                      {item.id}
                    </div>
                    <h2 className="text-base font-bold text-[#003B73] mt-0.5">
                      {item.facility.name}
                    </h2>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5" />
                      {item.facility.locationArea}
                    </p>
                  </div>
                  <ReservationStatusBadge status={item.status} />
                </div>

                <div className="grid grid-cols-2 gap-2.5 bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs">
                  <div>
                    <span className="text-slate-400 block">Tanggal</span>
                    <span className="font-mono font-semibold text-slate-900 inline-flex items-center gap-1 mt-0.5">
                      <CalendarDays className="w-3.5 h-3.5 text-[#003B73]" />
                      {item.bookingDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Jam Slot</span>
                    <span className="font-mono font-semibold text-slate-900 inline-flex items-center gap-1 mt-0.5">
                      <Clock className="w-3.5 h-3.5 text-[#003B73]" />
                      {item.startTime}–{item.endTime}
                    </span>
                  </div>
                </div>

                {item.checkInRecord && (
                  <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Check-In via{" "}
                      <strong>{item.checkInRecord.method}</strong> (
                      {item.checkInRecord.kioskTerminalId})
                    </span>
                  </div>
                )}

                {item.status === "CONFIRMED" && !item.canCancel && (
                  <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Batas waktu pembatalan mandiri telah lewat karena sudah
                    memasuki/melewati jam mulai (BR #6).
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setQrModalItem(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#003B73] cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Lihat QR Pass</span>
                </button>

                {item.status === "CONFIRMED" && (
                  <button
                    type="button"
                    id={`cancel-btn-${item.id}`}
                    disabled={!item.canCancel}
                    onClick={() => {
                      setActionError(null);
                      setCancelTarget(item);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
                    title={
                      item.canCancel
                        ? "Batalkan reservasi ini"
                        : "Tidak dapat dibatalkan setelah waktu mulai (BR #6)"
                    }
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancel Reservation</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* QR Code Pass Modal */}
      {qrModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setQrModalItem(null)}
          />
          <div className="relative z-10 w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-[#003B73] text-white flex items-center justify-between border-b-2 border-[#F39C12]">
              <h3 className="text-sm font-bold">Digital Pass Check-In</h3>
              <button
                type="button"
                onClick={() => setQrModalItem(null)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <QrCodeViewer
                qrToken={qrModalItem.qrToken}
                reservationId={qrModalItem.id}
                facilityName={qrModalItem.facility.name}
                bookingDate={qrModalItem.bookingDate}
                startTime={qrModalItem.startTime}
                endTime={qrModalItem.endTime}
              />
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">Status</span>
                <ReservationStatusBadge status={qrModalItem.status} />
              </div>
              <Link
                href="/kiosk"
                className="block w-full text-center py-2.5 rounded-xl bg-[#003B73] text-white text-xs font-bold hover:bg-[#002850]"
              >
                Buka Simulator Kiosk →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setCancelTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-rose-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-sm font-bold">Konfirmasi Pembatalan</h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Anda akan membatalkan reservasi{" "}
                <strong className="font-mono text-slate-900">
                  {cancelTarget.id}
                </strong>{" "}
                untuk <strong>{cancelTarget.facility.name}</strong> pada{" "}
                <strong className="font-mono">
                  {cancelTarget.bookingDate} {cancelTarget.startTime}–
                  {cancelTarget.endTime}
                </strong>
                . Slot akan langsung tersedia untuk pengguna lain (BR #7).
              </p>

              {actionError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 font-medium">
                  {actionError}
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  disabled={cancelling}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  id="confirm-cancel-btn"
                  onClick={handleConfirmCancel}
                  disabled={cancelling}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {cancelling ? "Membatalkan..." : "Ya, Batalkan Reservasi"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
