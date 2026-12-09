import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppNow, isReservationOverdueNoShow } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const now = getAppNow();

    const [demoUsers, confirmedReservations, todayCheckedIn] = await Promise.all([
      prisma.user.findMany({
        where: { isActive: true },
        select: {
          id: true,
          fullName: true,
          binusianCardId: true,
          nimOrNik: true,
          role: true,
          facultyOrUnit: true,
        },
        orderBy: { id: "asc" },
      }),
      prisma.reservation.findMany({
        where: { status: "CONFIRMED" },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              binusianCardId: true,
              nimOrNik: true,
              role: true,
            },
          },
          facility: { include: { schedule: true } },
        },
        orderBy: [{ bookingDate: "asc" }, { startTime: "asc" }],
      }),
      prisma.reservation.findMany({
        where: {
          bookingDate: now.dateStr,
          status: "CHECKED_IN",
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              binusianCardId: true,
              nimOrNik: true,
              role: true,
            },
          },
          facility: true,
          checkInRecord: true,
        },
        orderBy: [{ startTime: "asc" }],
      }),
    ]);

    const confirmedWithOverdue = confirmedReservations.map((r) => {
      const toleranceMin = r.facility.schedule?.noShowToleranceMin ?? 15;
      return {
        id: r.id,
        bookingDate: r.bookingDate,
        startTime: r.startTime,
        endTime: r.endTime,
        status: r.status,
        qrToken: r.qrToken,
        isToday: r.bookingDate === now.dateStr,
        isOverdue: isReservationOverdueNoShow(
          r.bookingDate,
          r.startTime,
          toleranceMin,
          now
        ),
        user: r.user,
        facility: {
          id: r.facility.id,
          name: r.facility.name,
          sportType: r.facility.sportType,
          locationArea: r.facility.locationArea,
        },
      };
    });

    const overdueCount = confirmedWithOverdue.filter((r) => r.isOverdue).length;

    return NextResponse.json({
      serverDate: now.dateStr,
      serverTime: now.timeStr,
      demoUsers,
      confirmedReservations: confirmedWithOverdue,
      todayCheckedIn,
      overdueCount,
    });
  } catch (error) {
    console.error("GET /api/kiosk/demo-data error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal memuat data simulator kiosk." },
      { status: 500 }
    );
  }
}
