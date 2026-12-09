import { NextResponse } from "next/server";
import { runNoShowAutoCancel } from "@/lib/booking-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const includeUpcomingToday = Boolean(body.includeUpcomingToday);

    const result = await runNoShowAutoCancel({ includeUpcomingToday });
    const message =
      result.count > 0
        ? `${result.count} reservasi melewati batas toleransi no-show telah dibatalkan otomatis (AUTO_CANCELLED) dan slot kembali tersedia (BR #7).`
        : "Tidak ada reservasi CONFIRMED yang melewati batas toleransi no-show saat ini.";

    return NextResponse.json({
      message,
      ...result,
    });
  } catch (error) {
    console.error("POST /api/kiosk/no-show-check error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal menjalankan pemeriksaan no-show." },
      { status: 500 }
    );
  }
}
