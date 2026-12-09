import crypto from "crypto";
import { prisma } from "./prisma";
import {
  addDays,
  generateDailySlots,
  getAppNow,
  isReservationOverdueNoShow,
  isSlotInPast,
  isValidDateString,
} from "./time";

export const ACTIVE_RESERVATION_STATUSES = ["CONFIRMED", "CHECKED_IN"] as const;

export class BookingError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface CreateReservationInput {
  userId: string;
  facilityId: string;
  bookingDate: string;
  startTime: string;
}

export async function createReservationTx(input: CreateReservationInput) {
  const { userId, facilityId, bookingDate, startTime } = input;
  const now = getAppNow();

  if (!facilityId || !bookingDate || !startTime) {
    throw new BookingError(
      400,
      "MISSING_FIELDS",
      "facilityId, bookingDate, dan startTime wajib diisi."
    );
  }

  if (!isValidDateString(bookingDate)) {
    throw new BookingError(
      400,
      "INVALID_DATE",
      "Format tanggal reservasi tidak valid (harus YYYY-MM-DD)."
    );
  }

  return prisma.$transaction(async (tx) => {
    // 1. BR #4: Registered and active user check
    const user = await tx.user.findUnique({
      where: { id: userId },
    });
    if (!user || !user.isActive) {
      throw new BookingError(
        403,
        "USER_INACTIVE",
        "Hanya pengguna BINUS terdaftar dan aktif yang diizinkan melakukan reservasi (BR #4)."
      );
    }

    // 2. Facility & Operating Schedule check
    const facility = await tx.sportsFacility.findUnique({
      where: { id: facilityId },
      include: { schedule: true },
    });

    if (!facility) {
      throw new BookingError(404, "FACILITY_NOT_FOUND", "Fasilitas olahraga tidak ditemukan.");
    }

    if (facility.status !== "ACTIVE") {
      throw new BookingError(
        400,
        "FACILITY_MAINTENANCE",
        `${facility.name} sedang dalam status MAINTENANCE dan tidak dapat dipesan saat ini (BR #8).`
      );
    }

    const openTime = facility.schedule?.openTime ?? "06:00";
    const closeTime = facility.schedule?.closeTime ?? "19:00";
    const slotDurationMin = facility.schedule?.slotDurationMin ?? 60;
    const maxAdvanceDays = facility.schedule?.maxAdvanceDays ?? 3;

    // 3. Date window check (BR #8 configurable maxAdvanceDays, default H-3)
    const minDate = now.dateStr;
    const maxDate = addDays(now.dateStr, maxAdvanceDays);
    if (bookingDate < minDate || bookingDate > maxDate) {
      throw new BookingError(
        400,
        "DATE_OUT_OF_RANGE",
        `Tanggal pemesanan harus berada dalam rentang ${minDate} s/d ${maxDate} (maksimal H-${maxAdvanceDays}, BR #8).`,
        { minDate, maxDate, maxAdvanceDays }
      );
    }

    // 4. BR #1 & BR #2: Validate exact operating hours & 1-hour slot
    const validSlots = generateDailySlots(openTime, closeTime, slotDurationMin);
    const matchedSlot = validSlots.find((s) => s.startTime === startTime);
    if (!matchedSlot) {
      throw new BookingError(
        400,
        "INVALID_SLOT",
        `Slot waktu ${startTime} tidak valid. Jam operasional adalah ${openTime}–${closeTime} dengan durasi tepat ${slotDurationMin} menit per slot (BR #1 & BR #2).`
      );
    }

    // 5. Reject past slots on today's date
    if (isSlotInPast(bookingDate, matchedSlot.startTime, now)) {
      throw new BookingError(
        400,
        "SLOT_IN_PAST",
        `Slot waktu ${matchedSlot.startTime}–${matchedSlot.endTime} sudah melewati waktu mulai saat ini (${now.timeStr}).`
      );
    }

    // 6. BR #3: No Court Conflict (same facility, date, slot in CONFIRMED or CHECKED_IN)
    const courtConflict = await tx.reservation.findFirst({
      where: {
        facilityId,
        bookingDate,
        startTime: matchedSlot.startTime,
        status: { in: [...ACTIVE_RESERVATION_STATUSES] },
      },
      include: {
        user: { select: { fullName: true } },
      },
    });

    if (courtConflict) {
      throw new BookingError(
        409,
        "COURT_CONFLICT",
        `Gagal (BR #3): ${facility.name} pada ${bookingDate} pukul ${matchedSlot.startTime}–${matchedSlot.endTime} sudah dipesan oleh pengguna lain.`,
        { conflictingReservationId: courtConflict.id }
      );
    }

    // 7. BR #5: No User Double-Booking (same user cannot book >1 court at the same date & slot)
    const userConflict = await tx.reservation.findFirst({
      where: {
        userId,
        bookingDate,
        startTime: matchedSlot.startTime,
        status: { in: [...ACTIVE_RESERVATION_STATUSES] },
      },
      include: {
        facility: { select: { name: true } },
      },
    });

    if (userConflict) {
      throw new BookingError(
        409,
        "USER_DOUBLE_BOOKING",
        `Gagal (BR #5): Anda sudah memiliki reservasi aktif pada ${bookingDate} pukul ${matchedSlot.startTime}–${matchedSlot.endTime} di ${userConflict.facility.name}. Satu pengguna hanya boleh memesan satu lapangan pada jam yang sama.`,
        {
          conflictingReservationId: userConflict.id,
          conflictingFacility: userConflict.facility.name,
        }
      );
    }

    // 8. Generate sequential Booking ID (RES-YYYYMMDD-NNN) and unique qrToken
    const compactDate = bookingDate.replace(/-/g, "");
    const idPrefix = `RES-${compactDate}-`;
    const existingDayReservations = await tx.reservation.findMany({
      where: { id: { startsWith: idPrefix } },
      select: { id: true },
    });

    let maxSeq = 0;
    for (const row of existingDayReservations) {
      const suffix = row.id.slice(idPrefix.length);
      const parsed = Number.parseInt(suffix, 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }

    const reservationId = `${idPrefix}${String(maxSeq + 1).padStart(3, "0")}`;
    const randomSuffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const qrToken = `QR-BINUS-${compactDate}-${randomSuffix}`;

    const created = await tx.reservation.create({
      data: {
        id: reservationId,
        userId,
        facilityId,
        bookingDate,
        startTime: matchedSlot.startTime,
        endTime: matchedSlot.endTime,
        status: "CONFIRMED",
        qrToken,
      },
      include: {
        facility: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            binusianCardId: true,
            nimOrNik: true,
            facultyOrUnit: true,
            role: true,
          },
        },
      },
    });

    return created;
  });
}

export async function runNoShowAutoCancel(options?: {
  includeUpcomingToday?: boolean;
}) {
  const now = getAppNow();
  const includeUpcomingToday = Boolean(options?.includeUpcomingToday);

  const confirmed = await prisma.reservation.findMany({
    where: { status: "CONFIRMED" },
    include: {
      facility: { include: { schedule: true } },
      user: {
        select: {
          id: true,
          fullName: true,
          nimOrNik: true,
          binusianCardId: true,
        },
      },
    },
    orderBy: [{ bookingDate: "asc" }, { startTime: "asc" }],
  });

  const candidates = confirmed.filter((res) => {
    const toleranceMin = res.facility.schedule?.noShowToleranceMin ?? 15;
    if (isReservationOverdueNoShow(res.bookingDate, res.startTime, toleranceMin, now)) {
      return true;
    }
    if (includeUpcomingToday && res.bookingDate === now.dateStr) {
      return true;
    }
    return false;
  });

  if (candidates.length === 0) {
    return {
      count: 0,
      checkedAt: `${now.dateStr} ${now.timeStr} UTC`,
      releasedReservations: [],
    };
  }

  const candidateIds = candidates.map((c) => c.id);

  await prisma.$transaction(async (tx) => {
    await tx.reservation.updateMany({
      where: {
        id: { in: candidateIds },
        status: "CONFIRMED",
      },
      data: { status: "AUTO_CANCELLED" },
    });
  });

  return {
    count: candidates.length,
    checkedAt: `${now.dateStr} ${now.timeStr} UTC`,
    releasedReservations: candidates.map((c) => ({
      id: c.id,
      bookingDate: c.bookingDate,
      startTime: c.startTime,
      endTime: c.endTime,
      facilityName: c.facility.name,
      userName: c.user.fullName,
      binusianCardId: c.user.binusianCardId,
    })),
  };
}
