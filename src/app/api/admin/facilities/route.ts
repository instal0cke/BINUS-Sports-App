import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { ACTIVE_RESERVATION_STATUSES } from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import { getAppNow } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const now = getAppNow();

    const [facilities, activeCounts] = await Promise.all([
      prisma.sportsFacility.findMany({
        include: { schedule: true },
        orderBy: { id: "asc" },
      }),
      prisma.reservation.groupBy({
        by: ["facilityId"],
        where: {
          bookingDate: { gte: now.dateStr },
          status: { in: [...ACTIVE_RESERVATION_STATUSES] },
        },
        _count: { id: true },
      }),
    ]);

    const countMap = new Map(
      activeCounts.map((c) => [c.facilityId, c._count.id])
    );

    const enriched = facilities.map((f) => ({
      ...f,
      upcomingActiveCount: countMap.get(f.id) ?? 0,
    }));

    return NextResponse.json({
      serverDate: now.dateStr,
      serverTime: now.timeStr,
      facilities: enriched,
    });
  } catch (error) {
    console.error("GET /api/admin/facilities error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal memuat daftar fasilitas." },
      { status: 500 }
    );
  }
}
