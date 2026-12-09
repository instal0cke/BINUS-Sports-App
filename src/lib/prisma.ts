import path from "path";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export function resolveDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw || raw === "file:./dev.db" || raw === "file:dev.db") {
    const absPath = path
      .resolve(process.cwd(), "prisma", "dev.db")
      .replace(/\\/g, "/");
    return `file:${absPath}`;
  }

  if (raw.startsWith("file:./") || raw.startsWith("file:../")) {
    const rel = raw.slice("file:".length);
    const absPath = path
      .resolve(process.cwd(), "prisma", rel)
      .replace(/\\/g, "/");
    return `file:${absPath}`;
  }

  return raw;
}

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      datasourceUrl: resolveDatabaseUrl(),
      log:
        process.env.NODE_ENV === "development"
          ? ["error", "warn"]
          : ["error"],
    });
  }
  return globalForPrisma.prisma;
}

// Lazy Proxy prevents PrismaClient initialization errors at module import time,
// allowing API route try/catch blocks to always return clean JSON error payloads.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrisma();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
