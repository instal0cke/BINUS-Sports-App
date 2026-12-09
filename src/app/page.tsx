"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useNotifications } from "@/components/NotificationProvider";
import { QrCodeViewer } from "@/components/QrCodeViewer";
import { FacilityStatusBadge } from "@/components/StatusBadge";
import { parseJsonSafe } from "@/lib/http";
import type {
  AvailabilityResponseDTO,
  AvailabilitySlotDTO,
  FacilityAvailabilityDTO,
  ReservationDTO,
} from "@/types/booking";

function addDaysLocal(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(
    dt.getUTCDate()
  )}`;
}

function formatDayLabel(dateStr: string, serverDate: string): string {
  if (dateStr === serverDate) return "Hari Ini";
  if (dateStr === addDaysLocal(serverDate, 1)) return "Besok";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
}

export default function ScheduleBookingPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { notify } = useNotifications();

  const [selectedDate, setSelectedDate] = useState<string>("");
  const [data, setData] = useState<AvailabilityResponseDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [mobileFacilityId, setMobileFacilityId] = useState<string>("");

  // Booking Modal State
  const [modalTarget, setModalTarget] = useState<{
    facility: FacilityAvailabilityDTO;
    slot: AvailabilitySlotDTO;
  } | null>(null);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedReservation, setConfirmedReservation] =
    useState<ReservationDTO | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  const fetchAvailability = useCallback(
    async (dateParam?: string) => {
      if (!user) return;
      setLoading(true);
      try {
        const query = dateParam ? `?date=${encodeURIComponent(dateParam)}` : "";
        const res = await fetch(`/api/availability${query}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const { data: json, errorText } =
          await parseJsonSafe<AvailabilityResponseDTO & { message?: string }>(
            res
          );
        if (!res.ok || !json) {
          notify({
            title: "Gagal Memuat Jadwal",
            message: json?.message || errorText || "Gagal memuat ketersediaan jadwal.",
            type: "error",
            category: "Schedule",
          });
          return;
        }
        setData(json);
        setSelectedDate((prev) => prev || json.selectedDate);
        if (json.facilities.length > 0) {
          setMobileFacilityId((prev) => prev || json.facilities[0].id);
        }
      } catch (err) {
        console.error("Failed loading availability:", err);
      } finally {
        setLoading(false);
      }
    },
    [user, router, notify]
  );

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchAvailability(selectedDate || undefined);
    });
    return () => {
      active = false;
    };
  }, [user, selectedDate, fetchAvailability]);

  const openBookingModal = (
    facility: FacilityAvailabilityDTO,
    slot: AvailabilitySlotDTO
  ) => {
    setBookingError(null);
    setConfirmedReservation(null);
    setModalTarget({ facility, slot });
  };

  const closeBookingModal = () => {
    setModalTarget(null);
    setBookingError(null);
    setConfirmedReservation(null);
  };

  const handleConfirmBooking = async () => {
    if (!modalTarget || !data) return;
    setBookingSubmitting(true);
    setBookingError(null);

    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facilityId: modalTarget.facility.id,
          bookingDate: data.selectedDate,
          startTime: modalTarget.slot.startTime,
        }),
      });

      const { data: json, errorText } = await parseJsonSafe<{
        reservation?: ReservationDTO;
        message?: string;
        error?: string;
      }>(res);
      if (!res.ok || !json?.reservation) {
        const errMsg =
          json?.message || errorText || "Gagal membuat reservasi.";
        setBookingError(errMsg);
        notify({
          title: "Reservasi Ditolak",
          message: errMsg,
          type: "error",
          category: json?.error || "Business Rule",
        });
        // Refresh availability in case another user booked it first (BR #7)
        await fetchAvailability(data.selectedDate);
        return;
      }

      setConfirmedReservation(json.reservation);
      notify({
        title: "Konfirmasi Reservasi Terkirim",
        message: `${json.reservation.id}: ${modalTarget.facility.name} (${data.selectedDate} ${modalTarget.slot.startTime}–${modalTarget.slot.endTime}). QR Code siap digunakan di Kiosk.`,
        type: "success",
        category: "Booking",
      });
      await fetchAvailability(data.selectedDate);
    } catch {
      setBookingError("Terjadi kesalahan jaringan saat menghubungi server.");
    } finally {
      setBookingSubmitting(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-500 text-sm">
        Memeriksa sesi BINUS SSO...
      </div>
    );
  }

  const quickDates: string[] = [];
  if (data) {
    const count = Math.min(Math.max(data.maxAdvanceDays, 0), 7);
    for (let i = 0; i <= count; i++) {
      quickDates.push(addDaysLocal(data.serverDate, i));
    }
  }

  // Summary metrics for selected date
  let totalAvailable = 0;
  let totalBooked = 0;
  let activeCourts = 0;
  if (data) {
    for (const f of data.facilities) {
      if (f.status === "ACTIVE") activeCourts++;
      for (const s of f.slots) {
        if (s.slotState === "AVAILABLE") totalAvailable++;
        if (s.slotState === "BOOKED" || s.slotState === "OWN_BOOKING") {
          totalBooked++;
        }
      }
    }
  }

  const activeMobileFacility =
    data?.facilities.find((f) => f.id === mobileFacilityId) ??
    data?.facilities[0] ??
    null;

  const renderSlotButton = (
    facility: FacilityAvailabilityDTO,
    slot: AvailabilitySlotDTO
  ) => {
    const timeLabel = `${slot.startTime}–${slot.endTime}`;

    if (slot.slotState === "AVAILABLE") {
      return (
        <button
          key={`${facility.id}-${slot.startTime}`}
          type="button"
          id={`slot-${facility.id}-${slot.startTime.replace(":", "")}`}
          onClick={() => openBookingModal(facility, slot)}
          className="w-full text-left px-3 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100 hover:border-emerald-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-950 tabular-nums">
              {timeLabel}
            </span>
            <span className="text-[11px] font-semibold text-emerald-700 group-hover:text-emerald-900">
              Available
            </span>
          </div>
          {slot.userHasOtherBookingAtTime && (
            <div className="mt-1 text-[10px] font-medium text-amber-800 bg-amber-100/80 px-1.5 py-0.5 rounded inline-block">
              Anda sudah booking di jam ini (BR #5)
            </div>
          )}
        </button>
      );
    }

    if (slot.slotState === "OWN_BOOKING") {
      return (
        <Link
          key={`${facility.id}-${slot.startTime}`}
          href="/my-bookings"
          className="block w-full text-left px-3 py-2.5 rounded-xl border border-[#003B73]/30 bg-sky-50 hover:bg-sky-100 transition-colors"
          title="Lihat atau batalkan reservasi Anda di halaman Reservasi Saya"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#003B73] tabular-nums">
              {timeLabel}
            </span>
            <span className="text-[11px] font-bold text-[#003B73]">
              Booking Anda
            </span>
          </div>
          <div className="text-[10px] text-sky-800 font-mono mt-0.5 truncate">
            {slot.reservationId} • {slot.reservationStatus}
          </div>
        </Link>
      );
    }

    if (slot.slotState === "BOOKED") {
      return (
        <div
          key={`${facility.id}-${slot.startTime}`}
          className="w-full px-3 py-2.5 rounded-xl border border-rose-200 bg-rose-50/80"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-rose-950 tabular-nums">
              {timeLabel}
            </span>
            <span className="text-[11px] font-semibold text-rose-700">
              Booked
            </span>
          </div>
          <div className="text-[10px] text-rose-700/90 mt-0.5 truncate">
            {slot.bookedBy || "Terisi"}
          </div>
        </div>
      );
    }

    if (slot.slotState === "MAINTENANCE") {
      return (
        <div
          key={`${facility.id}-${slot.startTime}`}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tabular-nums">
              {timeLabel}
            </span>
            <span className="text-[11px] font-medium inline-flex items-center gap-1">
              <Wrench className="w-3 h-3" />
              Maintenance
            </span>
          </div>
        </div>
      );
    }

    // PAST or out-of-window
    return (
      <div
        key={`${facility.id}-${slot.startTime}`}
        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-100/80 text-slate-400"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tabular-nums line-through">
            {timeLabel}
          </span>
          <span className="text-[11px] font-medium">Past / Closed</span>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Page Header & Real-time Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#003B73] tracking-tight">
            Jadwal & Reservasi Lapangan Real-Time
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Sports & Multipurpose Hall BINUS @Malang • Operasional 06:00–19:00
            (13 slot per hari, durasi tepat 1 jam)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data && (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
              <Clock className="w-4 h-4 text-[#003B73]" />
              <span>
                Waktu Server:{" "}
                <strong className="font-mono text-slate-900">
                  {data.serverDate} {data.serverTime} UTC
                </strong>
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => fetchAvailability(selectedDate || undefined)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh Jadwal</span>
          </button>
        </div>
      </div>

      {/* Date Picker & Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Quick Date Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1 inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#003B73]" />
              Pilih Tanggal (H-{data?.maxAdvanceDays ?? 3}):
            </span>
            {quickDates.map((d) => {
              const active = d === (data?.selectedDate || selectedDate);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(d)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#003B73] text-white border-[#003B73]"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div>{formatDayLabel(d, data?.serverDate ?? d)}</div>
                  <div
                    className={`text-[10px] font-mono ${
                      active ? "text-blue-100" : "text-slate-400"
                    }`}
                  >
                    {d}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Native Date Input enforcing min..max */}
          {data && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="schedule-date-picker"
                className="text-xs font-medium text-slate-600"
              >
                Kalender:
              </label>
              <input
                id="schedule-date-picker"
                type="date"
                value={selectedDate || data.selectedDate}
                min={data.minDate}
                max={data.maxDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#003B73]"
              />
            </div>
          )}
        </div>

        {/* Legend & KPI Summary */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded bg-emerald-200 border border-emerald-400" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded bg-sky-100 border border-[#003B73]/50" />
              Booking Anda
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded bg-rose-200 border border-rose-400" />
              Booked
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded bg-slate-200 border border-slate-300" />
              Maintenance / Past
            </span>
          </div>

          {data && (
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
              <span>
                Lapangan Aktif:{" "}
                <strong className="text-slate-900">
                  {activeCourts}/{data.facilities.length}
                </strong>
              </span>
              <span>
                Slot Tersedia:{" "}
                <strong className="text-emerald-700">{totalAvailable}</strong>
              </span>
              <span>
                Terisi:{" "}
                <strong className="text-rose-700">{totalBooked}</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Out of window alert if user manually picks out-of-range date */}
      {data && !data.isDateWithinWindow && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-center gap-3 text-xs text-amber-900">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
          <span>
            Tanggal <strong>{data.selectedDate}</strong> berada di luar batas
            pemesanan aktif ({data.minDate} s/d {data.maxDate}, maksimal H-
            {data.maxAdvanceDays}).
          </span>
        </div>
      )}

      {/* Mobile Court Selector Tabs */}
      {data && (
        <div className="md:hidden space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {data.facilities.map((facility) => {
              const selected = facility.id === activeMobileFacility?.id;
              return (
                <button
                  key={facility.id}
                  type="button"
                  onClick={() => setMobileFacilityId(facility.id)}
                  className={`px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#003B73] text-white border-[#003B73]"
                      : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  <div className="text-xs font-bold truncate">
                    {facility.name}
                  </div>
                  <div
                    className={`text-[10px] mt-0.5 ${
                      selected ? "text-blue-100" : "text-slate-400"
                    }`}
                  >
                    {facility.status}
                  </div>
                </button>
              );
            })}
          </div>

          {activeMobileFacility && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-[#003B73]">
                    {activeMobileFacility.name}
                  </h2>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {activeMobileFacility.locationArea}
                  </p>
                </div>
                <FacilityStatusBadge status={activeMobileFacility.status} />
              </div>

              <div className="space-y-2">
                {activeMobileFacility.slots.map((slot) =>
                  renderSlotButton(activeMobileFacility, slot)
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Desktop 4-Court Column Matrix */}
      {data ? (
        <div className="hidden md:grid grid-cols-2 xl:grid-cols-4 gap-5">
          {data.facilities.map((facility) => {
            const availCount = facility.slots.filter(
              (s) => s.slotState === "AVAILABLE"
            ).length;
            return (
              <section
                key={facility.id}
                className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden flex flex-col"
              >
                <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[#003B73]">
                        {facility.name}
                      </h2>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{facility.locationArea}</span>
                      </p>
                    </div>
                    <FacilityStatusBadge status={facility.status} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>
                      {facility.schedule?.openTime ?? "06:00"}–
                      {facility.schedule?.closeTime ?? "19:00"}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      {facility.status === "ACTIVE"
                        ? `${availCount} slot tersedia`
                        : "Tidak dapat dipesan"}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 space-y-2 flex-1">
                  {facility.slots.map((slot) => renderSlotButton(facility, slot))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          Memuat jadwal real-time fasilitas olahraga...
        </div>
      )}

      {/* Booking Confirmation & Digital Ticket Modal */}
      {modalTarget && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={closeBookingModal}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-[#003B73] text-white flex items-center justify-between border-b-2 border-[#F39C12]">
              <div className="flex items-center gap-2">
                {confirmedReservation ? (
                  <Sparkles className="w-5 h-5 text-[#F39C12]" />
                ) : (
                  <Calendar className="w-5 h-5 text-[#F39C12]" />
                )}
                <h3 className="text-sm font-bold">
                  {confirmedReservation
                    ? "E-Ticket & QR Code Reservasi"
                    : "Konfirmasi Reservasi Lapangan"}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeBookingModal}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {confirmedReservation ? (
                <>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-start gap-2.5 text-xs text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        Reservasi Dikonfirmasi (CONFIRMED)
                      </p>
                      <p className="mt-0.5 text-emerald-800">
                        Tunjukkan QR Code ini atau tap Binusian Card Anda (
                        <code className="font-mono font-semibold">
                          {user.binusianCardId}
                        </code>
                        ) di Kiosk saat kedatangan.
                      </p>
                    </div>
                  </div>

                  <QrCodeViewer
                    qrToken={confirmedReservation.qrToken}
                    reservationId={confirmedReservation.id}
                    facilityName={confirmedReservation.facility.name}
                    bookingDate={confirmedReservation.bookingDate}
                    startTime={confirmedReservation.startTime}
                    endTime={confirmedReservation.endTime}
                  />

                  <div className="flex items-center gap-2.5 pt-1">
                    <Link
                      href="/my-bookings"
                      className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-center text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Lihat Reservasi Saya
                    </Link>
                    <Link
                      href="/kiosk"
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#003B73] text-center text-xs font-bold text-white hover:bg-[#002850]"
                    >
                      Uji Check-In Kiosk →
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Fasilitas</span>
                      <span className="font-bold text-[#003B73]">
                        {modalTarget.facility.name}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Area</span>
                      <span className="font-medium text-slate-800">
                        {modalTarget.facility.locationArea}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Tanggal</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {data.selectedDate}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Slot Waktu (1 Jam)</span>
                      <span className="font-mono font-bold text-emerald-700">
                        {modalTarget.slot.startTime}–{modalTarget.slot.endTime}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex justify-between gap-2">
                      <span className="text-slate-500">Pemesan</span>
                      <span className="font-semibold text-slate-900">
                        {user.fullName} ({user.nimOrNik})
                      </span>
                    </div>
                  </div>

                  {modalTarget.slot.userHasOtherBookingAtTime && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2.5 text-xs text-amber-900">
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Peringatan BR #5:</strong> Anda sudah memiliki
                        reservasi aktif di lapangan lain pada jam{" "}
                        {modalTarget.slot.startTime}–{modalTarget.slot.endTime}.
                        Server akan menolak pemesanan ganda.
                      </span>
                    </div>
                  )}

                  {bookingError && (
                    <div
                      role="alert"
                      id="booking-error-alert"
                      className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex items-start gap-2.5 text-xs text-rose-900 font-medium"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{bookingError}</span>
                    </div>
                  )}

                  <div className="flex items-start gap-2 text-[11px] text-slate-500">
                    <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      Harap check-in di Kiosk maksimal{" "}
                      {modalTarget.facility.schedule?.noShowToleranceMin ?? 15}{" "}
                      menit setelah waktu mulai untuk menghindari auto-cancel.
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={closeBookingModal}
                      disabled={bookingSubmitting}
                      className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      id="confirm-booking-btn"
                      onClick={handleConfirmBooking}
                      disabled={bookingSubmitting}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#003B73] hover:bg-[#002850] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {bookingSubmitting
                        ? "Memproses..."
                        : "Konfirmasi Booking"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
