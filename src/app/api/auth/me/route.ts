import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    const demoUsers = await prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        fullName: true,
        email: true,
        binusianCardId: true,
        nimOrNik: true,
        facultyOrUnit: true,
        role: true,
        isActive: true,
      },
      orderBy: { id: "asc" },
    });

    return NextResponse.json({ user, demoUsers });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal mengambil data sesi pengguna." },
      { status: 500 }
    );
  }
}
