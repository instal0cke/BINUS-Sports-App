import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { runNoShowAutoCancel } from "@/lib/booking-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => ({}));
    const includeUpcomingToday = Boolean(body.includeUpcomingToday);

    const result = await runNoShowAutoCancel({ includeUpcomingToday });
    const message =
      result.count > 0
        ? `${result.count} reservasi no-show dibatalkan otomatis (AUTO_CANCELLED) dan slot lapangan langsung dibuka kembali (BR #7).`
        : "Tidak ada reservasi CONFIRMED yang melewati batas toleransi no-show.";

    return NextResponse.json({
      message,
      ...result,
    });
  } catch (error) {
    console.error("POST /api/admin/no-show-check error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal menjalankan pemeriksaan no-show." },
      { status: 500 }
    );
  }
}
