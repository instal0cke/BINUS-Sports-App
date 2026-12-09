import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAppNow, isSlotInPast } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;
    const { id } = await context.params;

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: { facility: true },
    });

    if (!reservation) {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "Reservasi tidak ditemukan." },
        { status: 404 }
      );
    }

    if (reservation.userId !== user.id) {
      return NextResponse.json(
        {
          error: "FORBIDDEN",
          message: "Anda hanya dapat membatalkan reservasi milik Anda sendiri.",
        },
        { status: 403 }
      );
    }

    if (reservation.status !== "CONFIRMED") {
      return NextResponse.json(
        {
          error: "INVALID_STATUS",
          message: `Reservasi dengan status ${reservation.status} tidak dapat dibatalkan.`,
        },
        { status: 400 }
      );
    }

    // BR #6: Reservations may be cancelled by the user ONLY before the scheduled startTime
    const now = getAppNow();
    if (isSlotInPast(reservation.bookingDate, reservation.startTime, now)) {
      return NextResponse.json(
        {
          error: "CANCELLATION_WINDOW_PASSED",
          message: `Gagal (BR #6): Pembatalan mandiri hanya dapat dilakukan sebelum waktu mulai (${reservation.bookingDate} ${reservation.startTime}). Waktu saat ini: ${now.dateStr} ${now.timeStr}.`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.reservation.update({
      where: { id },
      data: { status: "CANCELLED" },
      include: { facility: true },
    });

    return NextResponse.json({
      message: `Reservasi ${updated.id} berhasil dibatalkan. Slot ${updated.facility.name} (${updated.startTime}–${updated.endTime}) kini tersedia kembali (BR #7).`,
      reservation: updated,
    });
  } catch (error) {
    console.error("POST /api/reservations/[id]/cancel error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal membatalkan reservasi." },
      { status: 500 }
    );
  }
}
