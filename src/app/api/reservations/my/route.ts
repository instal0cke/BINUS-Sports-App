import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAppNow, isSlotInPast } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const now = getAppNow();
    const reservations = await prisma.reservation.findMany({
      where: { userId: user.id },
      include: {
        facility: true,
        checkInRecord: true,
      },
      orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
    });

    const enriched = reservations.map((r) => ({
      ...r,
      // BR #6: Self-cancellation only before scheduled startTime while CONFIRMED
      canCancel:
        r.status === "CONFIRMED" &&
        !isSlotInPast(r.bookingDate, r.startTime, now),
    }));

    return NextResponse.json({
      serverDate: now.dateStr,
      serverTime: now.timeStr,
      reservations: enriched,
    });
  } catch (error) {
    return handleApiError(
      "GET /api/reservations/my",
      error,
      "Gagal memuat daftar reservasi."
    );
  }
}
