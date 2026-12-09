import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateDailySlots,
  getAppNow,
  getDaysInMonth,
  isValidDateString,
  isValidMonthString,
} from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const now = getAppNow();
    const rawMode = request.nextUrl.searchParams.get("mode");
    const mode = rawMode === "monthly" ? "monthly" : "daily";

    const rawDate = request.nextUrl.searchParams.get("date");
    const date = rawDate && isValidDateString(rawDate) ? rawDate : now.dateStr;

    const rawMonth = request.nextUrl.searchParams.get("month");
    const month =
      rawMonth && isValidMonthString(rawMonth) ? rawMonth : now.monthStr;

    const facilities = await prisma.sportsFacility.findMany({
      include: { schedule: true },
      orderBy: { id: "asc" },
    });

    const where =
      mode === "monthly"
        ? { bookingDate: { startsWith: `${month}-` } }
        : { bookingDate: date };

    const reservations = await prisma.reservation.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            nimOrNik: true,
            binusianCardId: true,
            role: true,
            facultyOrUnit: true,
          },
        },
        facility: true,
        checkInRecord: true,
      },
      orderBy: [{ bookingDate: "asc" }, { startTime: "asc" }],
    });

    const daysInPeriod = mode === "monthly" ? getDaysInMonth(month) : 1;

    // KPI counts
    let confirmed = 0;
    let checkedIn = 0;
    let completed = 0;
    let cancelled = 0;
    let autoCancelled = 0;

    for (const r of reservations) {
      if (r.status === "CONFIRMED") confirmed++;
      else if (r.status === "CHECKED_IN") checkedIn++;
      else if (r.status === "COMPLETED") completed++;
      else if (r.status === "CANCELLED") cancelled++;
      else if (r.status === "AUTO_CANCELLED") autoCancelled++;
    }

    const totalBookings = reservations.length;
    const attendedTotal = checkedIn + completed;
    const utilizedSlots = confirmed + checkedIn + completed;

    // Per-court breakdown
    let totalSlotCapacity = 0;
    const byCourt = facilities.map((facility) => {
      const openTime = facility.schedule?.openTime ?? "06:00";
      const closeTime = facility.schedule?.closeTime ?? "19:00";
      const slotDurationMin = facility.schedule?.slotDurationMin ?? 60;
      const dailyCount = generateDailySlots(
        openTime,
        closeTime,
        slotDurationMin
      ).length;
      const capacity = dailyCount * daysInPeriod;
      totalSlotCapacity += capacity;

      const courtBookings = reservations.filter(
        (r) => r.facilityId === facility.id
      );

      let cConfirmed = 0;
      let cCheckedIn = 0;
      let cCompleted = 0;
      let cCancelled = 0;
      let cAutoCancelled = 0;

      for (const r of courtBookings) {
        if (r.status === "CONFIRMED") cConfirmed++;
        else if (r.status === "CHECKED_IN") cCheckedIn++;
        else if (r.status === "COMPLETED") cCompleted++;
        else if (r.status === "CANCELLED") cCancelled++;
        else if (r.status === "AUTO_CANCELLED") cAutoCancelled++;
      }

      const cUtilized = cConfirmed + cCheckedIn + cCompleted;
      const utilizationRate =
        capacity > 0 ? Number(((cUtilized / capacity) * 100).toFixed(1)) : 0;

      return {
        facilityId: facility.id,
        facilityName: facility.name,
        shortName: facility.name.replace(" Court", ""),
        sportType: facility.sportType,
        status: facility.status,
        total: courtBookings.length,
        confirmed: cConfirmed,
        checkedIn: cCheckedIn,
        completed: cCompleted,
        attended: cCheckedIn + cCompleted,
        cancelled: cCancelled,
        autoCancelled: cAutoCancelled,
        utilizedSlots: cUtilized,
        capacity,
        utilizationRate,
      };
    });

    const overallUtilizationRate =
      totalSlotCapacity > 0
        ? Number(((utilizedSlots / totalSlotCapacity) * 100).toFixed(1))
        : 0;

    // Peak hours distribution across standard 06:00-19:00 1-hour slots (13 buckets)
    const standardSlots = generateDailySlots("06:00", "19:00", 60);
    const peakHours = standardSlots.map((slot) => {
      const hourBookings = reservations.filter(
        (r) => r.startTime === slot.startTime
      );
      const attended = hourBookings.filter(
        (r) => r.status === "CHECKED_IN" || r.status === "COMPLETED"
      ).length;
      const activeOrFulfilled = hourBookings.filter(
        (r) =>
          r.status === "CONFIRMED" ||
          r.status === "CHECKED_IN" ||
          r.status === "COMPLETED"
      ).length;
      const cancelledCount = hourBookings.filter(
        (r) => r.status === "CANCELLED" || r.status === "AUTO_CANCELLED"
      ).length;

      return {
        startTime: slot.startTime,
        endTime: slot.endTime,
        label: slot.startTime,
        total: hourBookings.length,
        activeOrFulfilled,
        attended,
        cancelled: cancelledCount,
      };
    });

    const records = reservations.map((r) => ({
      id: r.id,
      bookingDate: r.bookingDate,
      startTime: r.startTime,
      endTime: r.endTime,
      status: r.status,
      facilityName: r.facility.name,
      sportType: r.facility.sportType,
      userName: r.user.fullName,
      nimOrNik: r.user.nimOrNik,
      binusianCardId: r.user.binusianCardId,
      role: r.user.role,
      checkInMethod: r.checkInRecord?.method ?? "-",
      checkInTime: r.checkInRecord?.checkInTime ?? null,
    }));

    return NextResponse.json({
      mode,
      date,
      month,
      daysInPeriod,
      periodLabel: mode === "monthly" ? `Bulan ${month}` : `Harian ${date}`,
      kpis: {
        totalBookings,
        confirmed,
        checkedIn,
        completed,
        attendedTotal,
        cancelled,
        autoCancelled,
        utilizedSlots,
        totalSlotCapacity,
        utilizationRate: overallUtilizationRate,
      },
      byCourt,
      peakHours,
      records,
    });
  } catch (error) {
    console.error("GET /api/admin/reports error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal menyusun laporan reservasi." },
      { status: 500 }
    );
  }
}
