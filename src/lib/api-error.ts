import { NextResponse } from "next/server";

export function handleApiError(
  scope: string,
  error: unknown,
  fallbackMessage: string
): NextResponse {
  console.error(`${scope} error:`, error);

  const rawMsg = error instanceof Error ? error.message : String(error ?? "");
  const lower = rawMsg.toLowerCase();

  if (
    lower.includes("@prisma/client did not initialize") ||
    lower.includes("prisma generate")
  ) {
    return NextResponse.json(
      {
        error: "PRISMA_NOT_GENERATED",
        message:
          "Prisma Client belum di-generate. Jalankan 'npx prisma generate' atau 'npm run setup' lalu restart server.",
      },
      { status: 500 }
    );
  }

  if (
    lower.includes("no such table") ||
    lower.includes("does not exist") ||
    lower.includes("unable to open the database file")
  ) {
    return NextResponse.json(
      {
        error: "DATABASE_NOT_READY",
        message:
          "Database SQLite belum siap (prisma/dev.db atau tabel belum dibuat). Jalankan 'npm run setup' lalu restart server.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      error: "INTERNAL_ERROR",
      message: fallbackMessage,
      ...(process.env.NODE_ENV === "development" && rawMsg
        ? { detail: rawMsg }
        : {}),
    },
    { status: 500 }
  );
}
