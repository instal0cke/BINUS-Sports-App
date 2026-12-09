import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { ACTIVE_RESERVATION_STATUSES } from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  generateDailySlots,
  getAppNow,
  isSlotInPast,
  isValidDateString,
} from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const now = getAppNow();
    const rawDate = request.nextUrl.searchParams.get("date");
    const selectedDate =
      rawDate && isValidDateString(rawDate) ? rawDate : now.dateStr;

    const facilities = await prisma.sportsFacility.findMany({
      include: { schedule: true },
      orderBy: { id: "asc" },
    });

    const maxAdvanceDays =
      facilities.length === 0
        ? 3
        : facilities.reduce((max, f) => {
            const days = f.schedule?.maxAdvanceDays ?? 3;
            return days > max ? days : max;
          }, 0);

    const minDate = now.dateStr;
    const maxDate = addDays(now.dateStr, maxAdvanceDays);
    const isDateWithinWindow =
      selectedDate >= minDate && selectedDate <= maxDate;

    const activeReservations = await prisma.reservation.findMany({
      where: {
        bookingDate: selectedDate,
        status: { in: [...ACTIVE_RESERVATION_STATUSES] },
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            role: true,
            nimOrNik: true,
          },
        },
      },
    });

    const reservationByFacilityAndStart = new Map<
      string,
      (typeof activeReservations)[number]
    >();
    const userReservationByStart = new Map<
      string,
      (typeof activeReservations)[number]
    >();

    for (const r of activeReservations) {
      reservationByFacilityAndStart.set(`${r.facilityId}|${r.startTime}`, r);
      if (r.userId === user.id) {
        userReservationByStart.set(r.startTime, r);
      }
    }

    const facilityViews = facilities.map((facility) => {
      const openTime = facility.schedule?.openTime ?? "06:00";
      const closeTime = facility.schedule?.closeTime ?? "19:00";
      const slotDurationMin = facility.schedule?.slotDurationMin ?? 60;
      const facMaxAdvanceDays = facility.schedule?.maxAdvanceDays ?? 3;
      const facMaxDate = addDays(now.dateStr, facMaxAdvanceDays);
      const isWithinFacWindow =
        selectedDate >= minDate && selectedDate <= facMaxDate;

      const dailySlots = generateDailySlots(openTime, closeTime, slotDurationMin);

      const slots = dailySlots.map((slot) => {
        const key = `${facility.id}|${slot.startTime}`;
        const existing = reservationByFacilityAndStart.get(key);
        const userOtherBooking = userReservationByStart.get(slot.startTime);

        if (facility.status !== "ACTIVE") {
          return {
            startTime: slot.startTime,
            endTime: slot.endTime,
            slotState: "MAINTENANCE" as const,
            reservationId: null,
            reservationStatus: null,
            bookedBy: null,
            userHasOtherBookingAtTime: Boolean(userOtherBooking),
          };
        }

        if (existing) {
          const isOwn = existing.userId === user.id;
          return {
            startTime: slot.startTime,
            endTime: slot.endTime,
            slotState: isOwn ? ("OWN_BOOKING" as const) : ("BOOKED" as const),
            reservationId: isOwn ? existing.id : null,
            reservationStatus: existing.status,
            bookedBy: isOwn
              ? "Anda"
              : `${existing.user.fullName} (${existing.user.role})`,
            userHasOtherBookingAtTime: Boolean(userOtherBooking),
          };
        }

        if (isSlotInPast(selectedDate, slot.startTime, now) || !isWithinFacWindow) {
          return {
            startTime: slot.startTime,
            endTime: slot.endTime,
            slotState: "PAST" as const,
            reservationId: null,
            reservationStatus: null,
            bookedBy: null,
            userHasOtherBookingAtTime: Boolean(userOtherBooking),
          };
        }

        return {
          startTime: slot.startTime,
          endTime: slot.endTime,
          slotState: "AVAILABLE" as const,
          reservationId: null,
          reservationStatus: null,
          bookedBy: null,
          userHasOtherBookingAtTime: Boolean(userOtherBooking),
        };
      });

      return {
        id: facility.id,
        name: facility.name,
        sportType: facility.sportType,
        locationArea: facility.locationArea,
        status: facility.status,
        schedule: facility.schedule,
        isWithinWindow: isWithinFacWindow,
        slots,
      };
    });

    return NextResponse.json({
      serverDate: now.dateStr,
      serverTime: now.timeStr,
      selectedDate,
      minDate,
      maxDate,
      maxAdvanceDays,
      isDateWithinWindow,
      facilities: facilityViews,
    });
  } catch (error) {
    console.error("GET /api/availability error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal memuat ketersediaan jadwal." },
      { status: 500 }
    );
  }
}
