import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const search = request.nextUrl.searchParams.get("search")?.trim().toLowerCase() ?? "";
    const facilityId = request.nextUrl.searchParams.get("facilityId")?.trim() ?? "";
    const date = request.nextUrl.searchParams.get("date")?.trim() ?? "";
    const status = request.nextUrl.searchParams.get("status")?.trim() ?? "";

    const where: Record<string, unknown> = {};
    if (facilityId && facilityId !== "ALL") {
      where.facilityId = facilityId;
    }
    if (date) {
      where.bookingDate = date;
    }
    if (status && status !== "ALL") {
      where.status = status;
    }

    const reservations = await prisma.reservation.findMany({
      where,
      include: {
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
        facility: true,
        checkInRecord: true,
      },
      orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }, { createdAt: "desc" }],
    });

    const filtered = search
      ? reservations.filter(
          (r) =>
            r.id.toLowerCase().includes(search) ||
            r.qrToken.toLowerCase().includes(search) ||
            r.user.fullName.toLowerCase().includes(search) ||
            r.user.nimOrNik.toLowerCase().includes(search) ||
            r.user.binusianCardId.toLowerCase().includes(search) ||
            r.facility.name.toLowerCase().includes(search)
        )
      : reservations;

    return NextResponse.json({
      total: filtered.length,
      reservations: filtered,
    });
  } catch (error) {
    console.error("GET /api/admin/reservations error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal memuat daftar reservasi admin." },
      { status: 500 }
    );
  }
}
