"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Ban,
  RefreshCw,
  Search,
  TimerOff,
} from "lucide-react";
import { useNotifications } from "@/components/NotificationProvider";
import { ReservationStatusBadge, RoleBadge } from "@/components/StatusBadge";
import { parseJsonSafe } from "@/lib/http";
import type { ReservationDTO } from "@/types/booking";

export function BookingsTab() {
  const { notify } = useNotifications();
  const [reservations, setReservations] = useState<ReservationDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [facilityId, setFacilityId] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [date, setDate] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [runningNoShow, setRunningNoShow] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (facilityId !== "ALL") params.set("facilityId", facilityId);
      if (status !== "ALL") params.set("status", status);
      if (date) params.set("date", date);

      const res = await fetch(`/api/admin/reservations?${params.toString()}`, {
        cache: "no-store",
      });
      const { data } = await parseJsonSafe<{ reservations?: ReservationDTO[] }>(
        res
      );
      if (!res.ok || !data) return;
      setReservations(Array.isArray(data.reservations) ? data.reservations : []);
    } finally {
      setLoading(false);
    }
  }, [search, facilityId, status, date]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadBookings();
    });
    return () => {
      active = false;
    };
  }, [loadBookings]);

  const handleForceCancel = async (item: ReservationDTO) => {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/reservations/${item.id}/force-cancel`, {
        method: "POST",
      });
      const { data, errorText } = await parseJsonSafe<{ message?: string }>(res);
      if (!res.ok || !data) {
        notify({
          title: "Force Cancel Gagal",
          message: data?.message || errorText || "Gagal membatalkan reservasi.",
          type: "error",
          category: "Admin",
        });
        return;
      }

      notify({
        title: "Force Cancel Berhasil",
        message: data.message || "Reservasi berhasil dibatalkan.",
        type: "warning",
        category: "Admin (BR #7 & BR #8)",
      });
      await loadBookings();
    } finally {
      setBusyId(null);
    }
  };

  const handleNoShowCheck = async () => {
    setRunningNoShow(true);
    try {
      const res = await fetch("/api/admin/no-show-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ includeUpcomingToday: false }),
      });
      const { data, errorText } = await parseJsonSafe<{
        count?: number;
        message?: string;
      }>(res);
      if (!res.ok || !data) {
        notify({
          title: "Pemeriksaan No-Show Gagal",
          message: errorText || "Gagal menjalankan pemeriksaan no-show.",
          type: "error",
          category: "Auto-Cancel (BR #7)",
        });
        return;
      }
      notify({
        title: "Simulasi Auto-Cancel No-Show (+15 Min)",
        message: data.message || "Pemeriksaan no-show selesai.",
        type: (data.count ?? 0) > 0 ? "warning" : "info",
        category: "Auto-Cancel (BR #7)",
      });
      await loadBookings();
    } finally {
      setRunningNoShow(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#003B73]">
              Semua Catatan Reservasi (BR #8)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cari, filter, force-cancel reservasi, atau jalankan simulasi
              pengecekan no-show otomatis.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="admin-no-show-btn"
              onClick={handleNoShowCheck}
              disabled={runningNoShow}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F39C12] hover:bg-amber-500 text-[#002850] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              <TimerOff className="w-4 h-4" />
              <span>
                {runningNoShow
                  ? "Memeriksa No-Show..."
                  : "Simulate No-Show Check (+15 Min)"}
              </span>
            </button>
            <button
              type="button"
              onClick={loadBookings}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID / Nama / NIM / QR..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#003B73]"
            />
          </div>

          <select
            value={facilityId}
            onChange={(e) => setFacilityId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
          >
            <option value="ALL">Semua Lapangan</option>
            <option value="fac-basketball">Basketball Court</option>
            <option value="fac-futsal">Futsal Court</option>
            <option value="fac-volleyball">Volleyball Court</option>
            <option value="fac-badminton">Badminton Court</option>
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
          >
            <option value="ALL">Semua Status</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="CHECKED_IN">CHECKED_IN</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="AUTO_CANCELLED">AUTO_CANCELLED</option>
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
            />
            {date && (
              <button
                type="button"
                onClick={() => setDate("")}
                className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4">Booking ID & QR</th>
                <th className="py-3 px-4">Pengguna</th>
                <th className="py-3 px-4">Fasilitas</th>
                <th className="py-3 px-4">Tanggal & Jam</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Memuat catatan reservasi...
                  </td>
                </tr>
              ) : reservations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Tidak ada reservasi yang sesuai filter.
                  </td>
                </tr>
              ) : (
                reservations.map((r) => {
                  const canForceCancel =
                    r.status === "CONFIRMED" || r.status === "CHECKED_IN";
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono">
                        <div className="font-bold text-slate-900">{r.id}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.qrToken}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <span>{r.user?.fullName}</span>
                          {r.user?.role && <RoleBadge role={r.user.role} />}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {r.user?.nimOrNik} • {r.user?.binusianCardId}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#003B73]">
                          {r.facility.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {r.facility.sportType}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <div className="font-semibold text-slate-900">
                          {r.bookingDate}
                        </div>
                        <div className="text-slate-600">
                          {r.startTime}–{r.endTime}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <ReservationStatusBadge status={r.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canForceCancel ? (
                          <button
                            type="button"
                            id={`force-cancel-${r.id}`}
                            disabled={busyId === r.id}
                            onClick={() => handleForceCancel(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>
                              {busyId === r.id ? "Memproses..." : "Force Cancel"}
                            </span>
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
