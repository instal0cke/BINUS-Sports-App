import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseTimeToMinutes } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;
    const { id } = await context.params;

    const existing = await prisma.sportsFacility.findUnique({
      where: { id },
      include: { schedule: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "Fasilitas olahraga tidak ditemukan." },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const nextStatus =
      body.status !== undefined ? String(body.status) : existing.status;

    if (nextStatus !== "ACTIVE" && nextStatus !== "MAINTENANCE") {
      return NextResponse.json(
        {
          error: "INVALID_STATUS",
          message: "Status fasilitas harus ACTIVE atau MAINTENANCE.",
        },
        { status: 400 }
      );
    }

    const openTime =
      typeof body.openTime === "string"
        ? body.openTime.trim()
        : (existing.schedule?.openTime ?? "06:00");
    const closeTime =
      typeof body.closeTime === "string"
        ? body.closeTime.trim()
        : (existing.schedule?.closeTime ?? "19:00");

    const openMin = parseTimeToMinutes(openTime);
    const closeMin = parseTimeToMinutes(closeTime);
    if (openMin < 0 || closeMin <= openMin) {
      return NextResponse.json(
        {
          error: "INVALID_OPERATING_HOURS",
          message: "Jam buka dan tutup harus berformat HH:MM yang valid dan jam tutup > jam buka.",
        },
        { status: 400 }
      );
    }

    const slotDurationMin =
      body.slotDurationMin !== undefined
        ? Number(body.slotDurationMin)
        : (existing.schedule?.slotDurationMin ?? 60);
    if (
      !Number.isInteger(slotDurationMin) ||
      slotDurationMin < 30 ||
      slotDurationMin > 180
    ) {
      return NextResponse.json(
        {
          error: "INVALID_SLOT_DURATION",
          message: "Durasi slot harus bilangan bulat antara 30 dan 180 menit.",
        },
        { status: 400 }
      );
    }

    const maxAdvanceDays =
      body.maxAdvanceDays !== undefined
        ? Number(body.maxAdvanceDays)
        : (existing.schedule?.maxAdvanceDays ?? 3);
    if (
      !Number.isInteger(maxAdvanceDays) ||
      maxAdvanceDays < 0 ||
      maxAdvanceDays > 30
    ) {
      return NextResponse.json(
        {
          error: "INVALID_ADVANCE_DAYS",
          message: "Batas hari pemesanan (maxAdvanceDays) harus antara 0 dan 30 hari.",
        },
        { status: 400 }
      );
    }

    const noShowToleranceMin =
      body.noShowToleranceMin !== undefined
        ? Number(body.noShowToleranceMin)
        : (existing.schedule?.noShowToleranceMin ?? 15);
    if (
      !Number.isInteger(noShowToleranceMin) ||
      noShowToleranceMin < 5 ||
      noShowToleranceMin > 60
    ) {
      return NextResponse.json(
        {
          error: "INVALID_TOLERANCE",
          message: "Toleransi no-show harus antara 5 dan 60 menit.",
        },
        { status: 400 }
      );
    }

    const applyScheduleToAll = Boolean(body.applyScheduleToAll);

    const updated = await prisma.$transaction(async (tx) => {
      const updatedFacility = await tx.sportsFacility.update({
        where: { id },
        data: { status: nextStatus },
      });

      if (applyScheduleToAll) {
        await tx.operatingSchedule.updateMany({
          data: {
            openTime,
            closeTime,
            slotDurationMin,
            maxAdvanceDays,
            noShowToleranceMin,
          },
        });
      } else {
        await tx.operatingSchedule.upsert({
          where: { facilityId: id },
          update: {
            openTime,
            closeTime,
            slotDurationMin,
            maxAdvanceDays,
            noShowToleranceMin,
          },
          create: {
            id: `sched-${id}`,
            facilityId: id,
            openTime,
            closeTime,
            slotDurationMin,
            maxAdvanceDays,
            noShowToleranceMin,
          },
        });
      }

      return tx.sportsFacility.findUnique({
        where: { id: updatedFacility.id },
        include: { schedule: true },
      });
    });

    return NextResponse.json({
      message: applyScheduleToAll
        ? `${updated?.name} diperbarui & kebijakan jadwal diterapkan ke seluruh fasilitas (BR #8).`
        : `${updated?.name} berhasil diperbarui (${updated?.status}).`,
      facility: updated,
    });
  } catch (error) {
    console.error("PATCH /api/admin/facilities/[id] error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal memperbarui fasilitas." },
      { status: 500 }
    );
  }
}
