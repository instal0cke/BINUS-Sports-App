"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, Printer, RefreshCw } from "lucide-react";
import { ReservationStatusBadge } from "@/components/StatusBadge";
import { parseJsonSafe } from "@/lib/http";

interface ReportsResponse {
  mode: "daily" | "monthly";
  date: string;
  month: string;
  daysInPeriod: number;
  periodLabel: string;
  kpis: {
    totalBookings: number;
    confirmed: number;
    checkedIn: number;
    completed: number;
    attendedTotal: number;
    cancelled: number;
    autoCancelled: number;
    utilizedSlots: number;
    totalSlotCapacity: number;
    utilizationRate: number;
  };
  byCourt: Array<{
    facilityId: string;
    facilityName: string;
    shortName: string;
    sportType: string;
    status: string;
    total: number;
    confirmed: number;
    checkedIn: number;
    completed: number;
    attended: number;
    cancelled: number;
    autoCancelled: number;
    utilizedSlots: number;
    capacity: number;
    utilizationRate: number;
  }>;
  peakHours: Array<{
    startTime: string;
    endTime: string;
    label: string;
    total: number;
    activeOrFulfilled: number;
    attended: number;
    cancelled: number;
  }>;
  records: Array<{
    id: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    status: string;
    facilityName: string;
    sportType: string;
    userName: string;
    nimOrNik: string;
    binusianCardId: string;
    role: string;
    checkInMethod: string;
  }>;
}

export function ReportsTab() {
  const [mode, setMode] = useState<"daily" | "monthly">("monthly");
  const [date, setDate] = useState("");
  const [month, setMonth] = useState("");
  const [report, setReport] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ mode });
      if (mode === "daily" && date) params.set("date", date);
      if (mode === "monthly" && month) params.set("month", month);

      const res = await fetch(`/api/admin/reports?${params.toString()}`, {
        cache: "no-store",
      });
      const { data } = await parseJsonSafe<ReportsResponse>(res);
      if (!res.ok || !data) return;
      setReport(data);
      if (!date) setDate(data.date);
      if (!month) setMonth(data.month);
    } finally {
      setLoading(false);
    }
  }, [mode, date, month]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadReport();
    });
    return () => {
      active = false;
    };
  }, [loadReport]);

  const handleExportCsv = () => {
    if (!report) return;
    const headers = [
      "Booking ID",
      "Date",
      "Start Time",
      "End Time",
      "Court",
      "User",
      "NIM/NIK",
      "Card ID",
      "Role",
      "Status",
      "Check-In Method",
    ];
    const escapeCsv = (val: string) =>
      `"${String(val).replaceAll('"', '""')}"`;

    const lines = [
      headers.map(escapeCsv).join(","),
      ...report.records.map((r) =>
        [
          r.id,
          r.bookingDate,
          r.startTime,
          r.endTime,
          r.facilityName,
          r.userName,
          r.nimOrNik,
          r.binusianCardId,
          r.role,
          r.status,
          r.checkInMethod,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `binus-sports-report-${report.mode}-${
      report.mode === "monthly" ? report.month : report.date
    }.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Report Controls (hidden when printing) */}
      <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              id="report-mode-daily"
              onClick={() => setMode("daily")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === "daily"
                  ? "bg-[#003B73] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Laporan Harian (Daily)
            </button>
            <button
              type="button"
              id="report-mode-monthly"
              onClick={() => setMode("monthly")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === "monthly"
                  ? "bg-[#003B73] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Laporan Bulanan (Monthly)
            </button>
          </div>

          {mode === "daily" ? (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
            />
          ) : (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
            />
          )}

          <button
            type="button"
            onClick={loadReport}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Refresh laporan"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            id="export-csv-btn"
            onClick={handleExportCsv}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-[#003B73]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            id="print-pdf-btn"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#003B73] hover:bg-[#002850] text-white text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#F39C12]" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Print Header */}
      {report && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-[#003B73]">
              Laporan Utilisasi Fasilitas Olahraga — {report.periodLabel}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              BINUS @Malang Sports & Multipurpose Hall • Kapasitas Periode:{" "}
              <strong className="font-mono">
                {report.kpis.totalSlotCapacity} slot
              </strong>{" "}
              ({report.daysInPeriod} hari ×{" "}
              {Math.round(
                report.kpis.totalSlotCapacity /
                  Math.max(report.daysInPeriod, 1)
              )}{" "}
              slot/hari)
            </p>
          </div>
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
            BR #9 Report
          </span>
        </div>
      )}

      {loading || !report ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          Menghitung analitik dan grafik laporan...
        </div>
      ) : (
        <>
          {/* 5 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-medium text-slate-500">
                Total Bookings
              </div>
              <div className="text-2xl font-extrabold text-[#003B73] mt-1 tabular-nums">
                {report.kpis.totalBookings}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Confirmed: {report.kpis.confirmed}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-medium text-slate-500">
                Checked-In / Attended
              </div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                {report.kpis.attendedTotal}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Check-In: {report.kpis.checkedIn} • Done: {report.kpis.completed}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-medium text-slate-500">
                Manual Cancelled
              </div>
              <div className="text-2xl font-extrabold text-rose-700 mt-1 tabular-nums">
                {report.kpis.cancelled}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Dibatalkan user/admin
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-medium text-slate-500">
                Auto-Cancelled
              </div>
              <div className="text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">
                {report.kpis.autoCancelled}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                No-show &gt; 15 menit
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 col-span-2 md:col-span-1">
              <div className="text-xs font-medium text-slate-500">
                Utilization Rate
              </div>
              <div className="text-2xl font-extrabold text-[#003B73] mt-1 tabular-nums">
                {report.kpis.utilizationRate}%
              </div>
              <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                {report.kpis.utilizedSlots}/{report.kpis.totalSlotCapacity} slot
              </div>
            </div>
          </div>

          {/* Recharts Bar Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Bookings per Court */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 print-break-inside-avoid">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#003B73]">
                  Distribusi Reservasi per Lapangan
                </h3>
                <p className="text-xs text-slate-500">
                  Perbandingan total booking, hadir (checked-in/completed), dan
                  batal.
                </p>
              </div>
              <div className="w-full h-[280px]">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart
                    data={report.byCourt}
                    margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="shortName"
                      tick={{ fontSize: 12, fill: "#334155" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "#64748B" }}
                    />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="total"
                      name="Total"
                      fill="#003B73"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="attended"
                      name="Hadir"
                      fill="#10B981"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="autoCancelled"
                      name="Auto-Cancel"
                      fill="#F39C12"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Peak Hours 06:00-19:00 */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 print-break-inside-avoid">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#003B73]">
                  Distribusi Jam Sibuk (Peak Hours 06:00–19:00)
                </h3>
                <p className="text-xs text-slate-500">
                  Jumlah pemesanan per slot 1 jam sepanjang jam operasional.
                </p>
              </div>
              <div className="w-full h-[280px]">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart
                    data={report.peakHours}
                    margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: "#334155" }}
                      interval={0}
                      angle={-30}
                      textAnchor="end"
                      height={45}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "#64748B" }}
                    />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="activeOrFulfilled"
                      name="Aktif / Terpenuhi"
                      fill="#003B73"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="cancelled"
                      name="Batal / No-Show"
                      fill="#F39C12"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Per-Court Utilization Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden print-break-inside-avoid">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-[#003B73]">
                Ringkasan Utilisasi per Lapangan
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/60 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Lapangan</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                    <th className="py-2.5 px-4 text-right">Confirmed</th>
                    <th className="py-2.5 px-4 text-right">Checked-In</th>
                    <th className="py-2.5 px-4 text-right">Completed</th>
                    <th className="py-2.5 px-4 text-right">Cancelled</th>
                    <th className="py-2.5 px-4 text-right">Auto-Cancel</th>
                    <th className="py-2.5 px-4 text-right">Utilisasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {report.byCourt.map((c) => (
                    <tr key={c.facilityId}>
                      <td className="py-2.5 px-4 font-bold text-[#003B73]">
                        {c.facilityName}
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold">
                        {c.total}
                      </td>
                      <td className="py-2.5 px-4 text-right">{c.confirmed}</td>
                      <td className="py-2.5 px-4 text-right text-emerald-700 font-semibold">
                        {c.checkedIn}
                      </td>
                      <td className="py-2.5 px-4 text-right">{c.completed}</td>
                      <td className="py-2.5 px-4 text-right text-rose-700">
                        {c.cancelled}
                      </td>
                      <td className="py-2.5 px-4 text-right text-amber-700">
                        {c.autoCancelled}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-[#003B73]">
                        {c.utilizationRate}% ({c.utilizedSlots}/{c.capacity})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detail Records Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#003B73]">
                Rincian Transaksi Reservasi ({report.records.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/60 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Booking ID</th>
                    <th className="py-2.5 px-4">Tanggal & Jam</th>
                    <th className="py-2.5 px-4">Lapangan</th>
                    <th className="py-2.5 px-4">Pemesan</th>
                    <th className="py-2.5 px-4">Check-In</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.records.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-slate-500"
                      >
                        Tidak ada catatan reservasi pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    report.records.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-2.5 px-4 font-mono font-semibold">
                          {rec.id}
                        </td>
                        <td className="py-2.5 px-4 font-mono">
                          {rec.bookingDate} • {rec.startTime}–{rec.endTime}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-[#003B73]">
                          {rec.facilityName}
                        </td>
                        <td className="py-2.5 px-4">
                          {rec.userName} ({rec.nimOrNik})
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">
                          {rec.checkInMethod}
                        </td>
                        <td className="py-2.5 px-4">
                          <ReservationStatusBadge status={rec.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
