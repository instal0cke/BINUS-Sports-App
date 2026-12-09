import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;
    const { id } = await context.params;

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: { facility: true, user: true },
    });

    if (!reservation) {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "Reservasi tidak ditemukan." },
        { status: 404 }
      );
    }

    if (reservation.status !== "CONFIRMED" && reservation.status !== "CHECKED_IN") {
      return NextResponse.json(
        {
          error: "INVALID_STATUS",
          message: `Reservasi berstatus ${reservation.status} tidak memerlukan force-cancel.`,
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
      message: `Force Cancel berhasil: Reservasi ${updated.id} (${reservation.user.fullName}) dibatalkan dan slot ${updated.facility.name} (${updated.startTime}–${updated.endTime}) kembali tersedia (BR #7 & BR #8).`,
      reservation: updated,
    });
  } catch (error) {
    console.error("POST /api/admin/reservations/[id]/force-cancel error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal membatalkan paksa reservasi." },
      { status: 500 }
    );
  }
}
