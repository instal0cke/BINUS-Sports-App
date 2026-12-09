import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppNow } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const method =
      body.method === "QR_CODE" ? "QR_CODE" : "BINUSIAN_CARD";
    const identifier =
      typeof body.identifier === "string" ? body.identifier.trim() : "";
    const reservationId =
      typeof body.reservationId === "string" ? body.reservationId.trim() : "";
    const kioskTerminalId =
      typeof body.kioskTerminalId === "string" && body.kioskTerminalId.trim()
        ? body.kioskTerminalId.trim()
        : "KIOSK-GOR-01";

    if (!identifier) {
      return NextResponse.json(
        {
          error: "MISSING_IDENTIFIER",
          message:
            method === "QR_CODE"
              ? "Masukkan atau scan QR Token / ID Reservasi."
              : "Tap atau masukkan Binusian Card ID (contoh: BC-884120).",
        },
        { status: 400 }
      );
    }

    const now = getAppNow();
    let targetReservationId = "";

    if (method === "QR_CODE") {
      const normalized = identifier.toUpperCase();
      const byToken = await prisma.reservation.findFirst({
        where: {
          OR: [{ qrToken: identifier }, { qrToken: normalized }, { id: identifier }, { id: normalized }],
        },
        include: {
          user: true,
          facility: true,
          checkInRecord: true,
        },
      });

      if (!byToken) {
        return NextResponse.json(
          {
            error: "QR_NOT_FOUND",
            message: `QR Code atau Booking ID "${identifier}" tidak ditemukan.`,
          },
          { status: 404 }
        );
      }

      if (!byToken.user.isActive) {
        return NextResponse.json(
          {
            error: "USER_INACTIVE",
            message: "Akun pengguna tidak aktif (BR #4).",
          },
          { status: 403 }
        );
      }

      if (byToken.status === "CHECKED_IN") {
        return NextResponse.json(
          {
            error: "ALREADY_CHECKED_IN",
            message: `Reservasi ${byToken.id} sudah melakukan check-in sebelumnya.`,
          },
          { status: 409 }
        );
      }

      if (byToken.status !== "CONFIRMED") {
        return NextResponse.json(
          {
            error: "INVALID_RESERVATION_STATUS",
            message: `Reservasi ${byToken.id} berstatus ${byToken.status} dan tidak dapat check-in.`,
          },
          { status: 400 }
        );
      }

      targetReservationId = byToken.id;
    } else {
      const normalizedCard = identifier.toUpperCase();
      const allUsers = await prisma.user.findMany();
      const user =
        allUsers.find(
          (u) =>
            u.binusianCardId.toUpperCase() === normalizedCard ||
            u.nimOrNik.toUpperCase() === normalizedCard
        ) ?? null;

      if (!user) {
        return NextResponse.json(
          {
            error: "CARD_NOT_FOUND",
            message: `Binusian Card "${identifier}" tidak terdaftar di sistem (BR #4).`,
          },
          { status: 404 }
        );
      }

      if (!user.isActive) {
        return NextResponse.json(
          {
            error: "USER_INACTIVE",
            message: `Kartu ${user.binusianCardId} milik pengguna non-aktif (BR #4).`,
          },
          { status: 403 }
        );
      }

      if (reservationId) {
        const specific = await prisma.reservation.findUnique({
          where: { id: reservationId },
        });
        if (!specific || specific.userId !== user.id) {
          return NextResponse.json(
            {
              error: "RESERVATION_MISMATCH",
              message: "Reservasi yang dipilih tidak sesuai dengan Binusian Card ini.",
            },
            { status: 404 }
          );
        }
        if (specific.status === "CHECKED_IN") {
          return NextResponse.json(
            {
              error: "ALREADY_CHECKED_IN",
              message: `Reservasi ${specific.id} sudah check-in.`,
            },
            { status: 409 }
          );
        }
        if (specific.status !== "CONFIRMED") {
          return NextResponse.json(
            {
              error: "INVALID_RESERVATION_STATUS",
              message: `Reservasi ${specific.id} berstatus ${specific.status}.`,
            },
            { status: 400 }
          );
        }
        targetReservationId = specific.id;
      } else {
        const userReservations = await prisma.reservation.findMany({
          where: {
            userId: user.id,
            status: "CONFIRMED",
          },
          orderBy: [{ bookingDate: "asc" }, { startTime: "asc" }],
        });

        if (userReservations.length === 0) {
          return NextResponse.json(
            {
              error: "NO_CONFIRMED_BOOKING",
              message: `Tidak ada reservasi aktif (CONFIRMED) untuk ${user.fullName} (${user.binusianCardId}).`,
            },
            { status: 404 }
          );
        }

        // Prioritize today's booking closest to current time, otherwise earliest upcoming booking
        const todayBookings = userReservations.filter(
          (r) => r.bookingDate === now.dateStr
        );
        const upcomingToday = todayBookings.find(
          (r) => r.endTime > now.timeStr
        );
        const chosen = upcomingToday ?? todayBookings[0] ?? userReservations[0];
        targetReservationId = chosen.id;
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.reservation.findUnique({
        where: { id: targetReservationId },
        include: { checkInRecord: true },
      });

      if (!existing || existing.status !== "CONFIRMED" || existing.checkInRecord) {
        throw new Error("RESERVATION_NOT_ELIGIBLE");
      }

      const updatedReservation = await tx.reservation.update({
        where: { id: targetReservationId },
        data: { status: "CHECKED_IN" },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              binusianCardId: true,
              nimOrNik: true,
              facultyOrUnit: true,
              role: true,
            },
          },
          facility: true,
        },
      });

      const checkInId = `CHK-${now.dateStr.replace(/-/g, "")}-${crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase()}`;

      const checkInRecord = await tx.checkInRecord.create({
        data: {
          id: checkInId,
          reservationId: targetReservationId,
          method,
          kioskTerminalId,
        },
      });

      return { updatedReservation, checkInRecord };
    });

    return NextResponse.json({
      message: "Check-In Berhasil — Selamat Bermain!",
      reservation: result.updatedReservation,
      checkInRecord: result.checkInRecord,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "RESERVATION_NOT_ELIGIBLE") {
      return NextResponse.json(
        {
          error: "RESERVATION_NOT_ELIGIBLE",
          message: "Reservasi sudah check-in atau tidak lagi berstatus CONFIRMED.",
        },
        { status: 409 }
      );
    }

    console.error("POST /api/kiosk/checkin error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal memproses check-in di kiosk." },
      { status: 500 }
    );
  }
}
