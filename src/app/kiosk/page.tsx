"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  MonitorCheck,
  QrCode,
  RefreshCw,
  TimerOff,
  UserCheck,
} from "lucide-react";
import { useNotifications } from "@/components/NotificationProvider";
import { ReservationStatusBadge, RoleBadge } from "@/components/StatusBadge";
import { parseJsonSafe } from "@/lib/http";

interface DemoUserSummary {
  id: string;
  fullName: string;
  binusianCardId: string;
  nimOrNik: string;
  role: string;
  facultyOrUnit: string;
}

interface ConfirmedKioskItem {
  id: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: string;
  qrToken: string;
  isToday: boolean;
  isOverdue: boolean;
  user: {
    id: string;
    fullName: string;
    binusianCardId: string;
    nimOrNik: string;
    role: string;
  };
  facility: {
    id: string;
    name: string;
    sportType: string;
    locationArea: string;
  };
}

interface CheckedInItem {
  id: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  user: {
    fullName: string;
    binusianCardId: string;
    role: string;
  };
  facility: {
    name: string;
  };
  checkInRecord: {
    method: string;
    checkInTime: string;
    kioskTerminalId: string;
  } | null;
}

export default function KioskSimulatorPage() {
  const { notify } = useNotifications();

  const [mode, setMode] = useState<"BINUSIAN_CARD" | "QR_CODE">(
    "BINUSIAN_CARD"
  );
  const [cardInput, setCardInput] = useState("BC-884120");
  const [qrInput, setQrInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [runningNoShow, setRunningNoShow] = useState(false);

  const [demoUsers, setDemoUsers] = useState<DemoUserSummary[]>([]);
  const [confirmedQueue, setConfirmedQueue] = useState<ConfirmedKioskItem[]>(
    []
  );
  const [todayCheckedIn, setTodayCheckedIn] = useState<CheckedInItem[]>([]);
  const [overdueCount, setOverdueCount] = useState(0);
  const [serverClock, setServerClock] = useState<{
    date: string;
    time: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const [checkInSuccess, setCheckInSuccess] = useState<{
    message: string;
    reservationId: string;
    facilityName: string;
    bookingDate: string;
    timeRange: string;
    userName: string;
    cardId: string;
    method: string;
    terminalId: string;
  } | null>(null);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  const fetchDemoData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/kiosk/demo-data", { cache: "no-store" });
      const { data, errorText } = await parseJsonSafe<{
        demoUsers?: DemoUserSummary[];
        confirmedReservations?: ConfirmedKioskItem[];
        todayCheckedIn?: CheckedInItem[];
        overdueCount?: number;
        serverDate?: string;
        serverTime?: string;
        message?: string;
      }>(res);
      if (!res.ok || !data) {
        setCheckInError(
          data?.message ||
            errorText ||
            "Gagal memuat data kiosk. Pastikan database telah di-setup."
        );
        return;
      }
      setDemoUsers(Array.isArray(data.demoUsers) ? data.demoUsers : []);
      const queue: ConfirmedKioskItem[] = Array.isArray(
        data.confirmedReservations
      )
        ? data.confirmedReservations
        : [];
      setConfirmedQueue(queue);
      setTodayCheckedIn(
        Array.isArray(data.todayCheckedIn) ? data.todayCheckedIn : []
      );
      setOverdueCount(Number(data.overdueCount || 0));
      if (data.serverDate && data.serverTime) {
        setServerClock({ date: data.serverDate, time: data.serverTime });
      }
      if (queue.length > 0) {
        setQrInput((prev) => prev || queue[0].qrToken);
      }
    } catch (err) {
      console.error("Failed loading kiosk data:", err);
      setCheckInError("Gagal menghubungi server kiosk.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchDemoData();
    });
    return () => {
      active = false;
    };
  }, [fetchDemoData]);

  const submitCheckIn = async (
    chosenMethod: "BINUSIAN_CARD" | "QR_CODE",
    identifier: string,
    reservationId?: string
  ) => {
    setSubmitting(true);
    setCheckInError(null);
    setCheckInSuccess(null);

    try {
      const res = await fetch("/api/kiosk/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: chosenMethod,
          identifier,
          reservationId,
          kioskTerminalId: "KIOSK-GOR-01",
        }),
      });
      const { data, errorText } = await parseJsonSafe<{
        message?: string;
        reservation?: {
          id: string;
          bookingDate: string;
          startTime: string;
          endTime: string;
          facility: { name: string };
          user: { fullName: string; binusianCardId: string };
        };
        checkInRecord?: { method: string; kioskTerminalId: string };
      }>(res);

      if (!res.ok || !data?.reservation || !data?.checkInRecord) {
        const errMsg = data?.message || errorText || "Check-in gagal.";
        setCheckInError(errMsg);
        notify({
          title: "Kiosk Check-In Gagal",
          message: errMsg,
          type: "error",
          category: "Kiosk",
        });
        return;
      }

      const r = data.reservation;
      const rec = data.checkInRecord;
      setCheckInSuccess({
        message: data.message || "Check-In Berhasil — Selamat Bermain!",
        reservationId: r.id,
        facilityName: r.facility.name,
        bookingDate: r.bookingDate,
        timeRange: `${r.startTime}–${r.endTime}`,
        userName: r.user.fullName,
        cardId: r.user.binusianCardId,
        method: rec.method,
        terminalId: rec.kioskTerminalId,
      });

      notify({
        title: "Check-In Berhasil",
        message: `${r.user.fullName} check-in di ${r.facility.name} (${r.startTime}–${r.endTime}).`,
        type: "success",
        category: "Kiosk",
      });

      await fetchDemoData();
    } catch {
      setCheckInError("Terjadi kesalahan jaringan pada terminal kiosk.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const idValue = mode === "BINUSIAN_CARD" ? cardInput : qrInput;
    await submitCheckIn(mode, idValue);
  };

  const handleRunNoShowCheck = async () => {
    setRunningNoShow(true);
    setCheckInError(null);
    try {
      const res = await fetch("/api/kiosk/no-show-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ includeUpcomingToday: false }),
      });
      const { data, errorText } = await parseJsonSafe<{
        count?: number;
        message?: string;
      }>(res);
      if (!res.ok || !data) {
        const errMsg = errorText || "Gagal menjalankan pemeriksaan no-show.";
        setCheckInError(errMsg);
        notify({
          title: "Pemeriksaan No-Show Gagal",
          message: errMsg,
          type: "error",
          category: "Auto-Cancel (BR #7)",
        });
        return;
      }
      notify({
        title: "Pemeriksaan No-Show (+15 Menit)",
        message: data.message || "Pemeriksaan no-show selesai.",
        type: (data.count ?? 0) > 0 ? "warning" : "info",
        category: "Auto-Cancel (BR #7)",
      });
      await fetchDemoData();
    } catch {
      setCheckInError("Gagal menghubungi server kiosk.");
    } finally {
      setRunningNoShow(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Terminal Banner */}
      <div className="bg-[#003B73] text-white rounded-2xl p-5 sm:p-6 border-b-4 border-[#F39C12] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#F39C12] text-[#002850] flex items-center justify-center shrink-0">
            <MonitorCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300 font-bold">
              Terminal ID: KIOSK-GOR-01 • Sports Hall Gate
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">
              Binusian Card & QR Code Check-In Simulator
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 mt-1">
              Simulasi UC-4 (Check-In at Facility) & UC-6 (Auto-Cancel No-Show +15 Menit)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {serverClock && (
            <div className="px-3.5 py-2 rounded-xl bg-white/10 text-xs font-mono flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#F39C12]" />
              <span>
                {serverClock.date} {serverClock.time} UTC
              </span>
            </div>
          )}
          <button
            type="button"
            id="kiosk-no-show-btn"
            onClick={handleRunNoShowCheck}
            disabled={runningNoShow}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F39C12] hover:bg-amber-400 text-[#002850] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            <TimerOff className="w-4 h-4" />
            <span>
              {runningNoShow
                ? "Memeriksa..."
                : `Simulate No-Show Check (+15 Min)${
                    overdueCount > 0 ? ` (${overdueCount})` : ""
                  }`}
            </span>
          </button>
          <button
            type="button"
            onClick={fetchDemoData}
            disabled={loading}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Refresh data kiosk"
            aria-label="Refresh data kiosk"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Check-In Terminal Form */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
              <button
                type="button"
                id="kiosk-tab-card"
                onClick={() => {
                  setMode("BINUSIAN_CARD");
                  setCheckInError(null);
                }}
                className={`py-3.5 px-4 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
                  mode === "BINUSIAN_CARD"
                    ? "border-[#003B73] text-[#003B73] bg-white"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>Tap Binusian Card</span>
              </button>
              <button
                type="button"
                id="kiosk-tab-qr"
                onClick={() => {
                  setMode("QR_CODE");
                  setCheckInError(null);
                }}
                className={`py-3.5 px-4 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
                  mode === "QR_CODE"
                    ? "border-[#003B73] text-[#003B73] bg-white"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <QrCode className="w-4 h-4" />
                <span>Scan Digital QR Code</span>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-5 sm:p-6 space-y-4">
              {mode === "BINUSIAN_CARD" ? (
                <>
                  <div>
                    <label
                      htmlFor="kiosk-card-input"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Binusian Card ID / NIM / NIK
                    </label>
                    <input
                      id="kiosk-card-input"
                      type="text"
                      value={cardInput}
                      onChange={(e) => setCardInput(e.target.value)}
                      placeholder="Contoh: BC-884120"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#003B73]"
                      required
                    />
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 mb-2">
                      Quick Tap Kartu Demo:
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {demoUsers.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setCardInput(u.binusianCardId)}
                          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            cardInput.toUpperCase() ===
                            u.binusianCardId.toUpperCase()
                              ? "border-[#003B73] bg-sky-50"
                              : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {u.fullName}
                          </div>
                          <div className="text-[11px] font-mono text-[#003B73] font-semibold mt-0.5">
                            {u.binusianCardId}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="kiosk-qr-input"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      QR Token atau Booking ID
                    </label>
                    <input
                      id="kiosk-qr-input"
                      type="text"
                      value={qrInput}
                      onChange={(e) => setQrInput(e.target.value)}
                      placeholder="Contoh: QR-BINUS-20261209-XXXXXX"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#003B73]"
                      required
                    />
                  </div>

                  {confirmedQueue.length > 0 && (
                    <div>
                      <label
                        htmlFor="kiosk-qr-select"
                        className="block text-[11px] font-semibold text-slate-500 mb-1.5"
                      >
                        Pilih QR Token dari Antrean CONFIRMED:
                      </label>
                      <select
                        id="kiosk-qr-select"
                        value={qrInput}
                        onChange={(e) => setQrInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white focus:outline-none focus:ring-2 focus:ring-[#003B73]"
                      >
                        {confirmedQueue.map((item) => (
                          <option key={item.id} value={item.qrToken}>
                            {item.qrToken} — {item.user.fullName} (
                            {item.facility.name}, {item.bookingDate}{" "}
                            {item.startTime})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                id="kiosk-checkin-submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-[#003B73] hover:bg-[#002850] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-[#F39C12]" />
                <span>
                  {submitting
                    ? "Memverifikasi Check-In..."
                    : mode === "BINUSIAN_CARD"
                      ? "Tap Binusian Card & Check-In"
                      : "Verifikasi QR Code & Check-In"}
                </span>
              </button>
            </form>
          </div>

          {/* Kiosk Result Feedback */}
          {checkInSuccess && (
            <div
              id="kiosk-success-banner"
              className="rounded-2xl bg-emerald-50 border-2 border-emerald-400 p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                <div>
                  <h2 className="text-base font-extrabold text-emerald-950">
                    {checkInSuccess.message}
                  </h2>
                  <p className="text-xs text-emerald-800">
                    Status reservasi diperbarui menjadi{" "}
                    <strong>CHECKED_IN</strong>.
                  </p>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-emerald-200 p-3.5 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 block">Booking ID</span>
                  <span className="font-mono font-bold text-slate-900">
                    {checkInSuccess.reservationId}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Lapangan</span>
                  <span className="font-bold text-[#003B73]">
                    {checkInSuccess.facilityName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Pengguna</span>
                  <span className="font-semibold text-slate-800">
                    {checkInSuccess.userName} ({checkInSuccess.cardId})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Jadwal</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {checkInSuccess.bookingDate} {checkInSuccess.timeRange}
                  </span>
                </div>
              </div>
            </div>
          )}

          {checkInError && (
            <div
              role="alert"
              id="kiosk-error-banner"
              className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-xs text-rose-900 font-medium"
            >
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <span>{checkInError}</span>
            </div>
          )}
        </div>

        {/* Right: Live Kiosk Queue & Checked-In Board */}
        <div className="lg:col-span-7 space-y-5">
          {/* Confirmed Queue */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#003B73]">
                  Antrean Reservasi Aktif (CONFIRMED)
                </h2>
                <p className="text-xs text-slate-500">
                  Klik &ldquo;1-Tap Check-In&rdquo; untuk langsung memverifikasi
                  reservasi di kiosk.
                </p>
              </div>
              <span className="text-xs font-mono font-bold bg-sky-50 text-[#003B73] border border-sky-200 px-2.5 py-1 rounded-full">
                {confirmedQueue.length} Menunggu
              </span>
            </div>

            <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
              {confirmedQueue.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Tidak ada reservasi berstatus CONFIRMED saat ini.
                </div>
              ) : (
                confirmedQueue.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-900">
                          {item.id}
                        </span>
                        <RoleBadge role={item.user.role} />
                        {item.isOverdue && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            Overdue No-Show
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-[#003B73]">
                        {item.facility.name} •{" "}
                        <span className="font-mono text-slate-800">
                          {item.bookingDate} {item.startTime}–{item.endTime}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>{item.user.fullName}</span>
                        <span className="font-mono text-slate-500">
                          Card: {item.user.binusianCardId}
                        </span>
                        <span className="font-mono text-slate-500">
                          QR: {item.qrToken}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        submitCheckIn(
                          "BINUSIAN_CARD",
                          item.user.binusianCardId,
                          item.id
                        )
                      }
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      1-Tap Check-In
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Today Checked-In List */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#003B73]">
                Sudah Check-In Hari Ini ({serverClock?.date ?? ""})
              </h2>
              <span className="text-xs font-mono font-bold text-emerald-700">
                {todayCheckedIn.length} Hadir
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {todayCheckedIn.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Belum ada check-in tercatat hari ini.
                </div>
              ) : (
                todayCheckedIn.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {item.user.fullName}{" "}
                        <span className="font-mono text-slate-500 font-normal">
                          ({item.user.binusianCardId})
                        </span>
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        {item.facility.name} •{" "}
                        <span className="font-mono">
                          {item.startTime}–{item.endTime}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <ReservationStatusBadge status="CHECKED_IN" />
                      {item.checkInRecord && (
                        <div className="text-[10px] font-mono text-slate-500">
                          {item.checkInRecord.method}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
