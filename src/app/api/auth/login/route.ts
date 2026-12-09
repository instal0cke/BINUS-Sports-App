import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const identifier =
      typeof body.identifier === "string" ? body.identifier.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    let matchedUser = null;

    if (userId) {
      matchedUser = await prisma.user.findUnique({
        where: { id: userId },
      });
    } else if (identifier) {
      if (!password.trim()) {
        return NextResponse.json(
          {
            error: "PASSWORD_REQUIRED",
            message: "Masukkan password BINUS SSO (untuk demo, isi kata sandi apa saja).",
          },
          { status: 400 }
        );
      }

      const normalized = identifier.toLowerCase();
      const allUsers = await prisma.user.findMany();
      matchedUser =
        allUsers.find(
          (u) =>
            u.email.toLowerCase() === normalized ||
            u.nimOrNik.toLowerCase() === normalized ||
            u.binusianCardId.toLowerCase() === normalized
        ) ?? null;
    } else {
      return NextResponse.json(
        {
          error: "INVALID_REQUEST",
          message: "Pilih akun demo atau masukkan Email / NIM / NIK / Binusian Card ID.",
        },
        { status: 400 }
      );
    }

    if (!matchedUser) {
      return NextResponse.json(
        {
          error: "INVALID_CREDENTIALS",
          message:
            "Akun BINUS tidak ditemukan (BR #4). Pastikan menggunakan Email, NIM/NIK, atau Binusian Card ID yang terdaftar.",
        },
        { status: 401 }
      );
    }

    if (!matchedUser.isActive) {
      return NextResponse.json(
        {
          error: "USER_INACTIVE",
          message:
            "Akun Anda berstatus non-aktif dan tidak memiliki izin akses fasilitas (BR #4).",
        },
        { status: 403 }
      );
    }

    const safeUser = {
      id: matchedUser.id,
      fullName: matchedUser.fullName,
      email: matchedUser.email,
      binusianCardId: matchedUser.binusianCardId,
      nimOrNik: matchedUser.nimOrNik,
      facultyOrUnit: matchedUser.facultyOrUnit,
      role: matchedUser.role,
      isActive: matchedUser.isActive,
    };

    const response = NextResponse.json({
      message: `Selamat datang, ${matchedUser.fullName}!`,
      user: safeUser,
    });

    response.cookies.set(SESSION_COOKIE_NAME, matchedUser.id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Gagal memproses login." },
      { status: 500 }
    );
  }
}
