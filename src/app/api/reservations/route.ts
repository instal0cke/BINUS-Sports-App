import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { BookingError, createReservationTx } from "@/lib/booking-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const body = await request.json().catch(() => ({}));
    const facilityId =
      typeof body.facilityId === "string" ? body.facilityId.trim() : "";
    const bookingDate =
      typeof body.bookingDate === "string" ? body.bookingDate.trim() : "";
    const startTime =
      typeof body.startTime === "string" ? body.startTime.trim() : "";

    const reservation = await createReservationTx({
      userId: user.id,
      facilityId,
      bookingDate,
      startTime,
    });

    return NextResponse.json(
      {
        message: "Reservasi berhasil dikonfirmasi! Simpan ID & QR Code untuk check-in.",
        reservation,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof BookingError) {
      return NextResponse.json(
        {
          error: error.code,
          message: error.message,
          details: error.details,
        },
        { status: error.status }
      );
    }

    return handleApiError(
      "POST /api/reservations",
      error,
      "Gagal membuat reservasi."
    );
  }
}
