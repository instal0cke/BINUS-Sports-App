import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { User } from "@prisma/client";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "binus_session";

export type SafeUser = Pick<
  User,
  | "id"
  | "fullName"
  | "email"
  | "binusianCardId"
  | "nimOrNik"
  | "facultyOrUnit"
  | "role"
  | "isActive"
>;

export async function getSessionUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies();
  const userId = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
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
  });

  // BR #4: Only registered and active users may access and reserve facilities
  if (!user || !user.isActive) {
    return null;
  }

  return user;
}

export async function requireAuth(): Promise<
  { user: SafeUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        {
          error: "UNAUTHORIZED",
          message:
            "Akses ditolak (BR #4): Hanya pengguna terdaftar dan aktif yang dapat mengakses sistem. Silakan login terlebih dahulu.",
        },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export async function requireAdmin(): Promise<
  { user: SafeUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth;

  if (auth.user.role !== "ADMIN") {
    return {
      errorResponse: NextResponse.json(
        {
          error: "FORBIDDEN",
          message:
            "Akses khusus Administrator (BR #8): Anda tidak memiliki izin untuk mengakses panel ini.",
        },
        { status: 403 }
      ),
    };
  }

  return { user: auth.user };
}
