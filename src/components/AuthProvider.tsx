"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { parseJsonSafe } from "@/lib/http";
import type { AppUser } from "@/types/booking";

interface AuthContextValue {
  user: AppUser | null;
  demoUsers: AppUser[];
  loading: boolean;
  refreshUser: () => Promise<AppUser | null>;
  loginWithUserId: (userId: string) => Promise<{ ok: boolean; user?: AppUser; error?: string }>;
  loginWithCredentials: (
    identifier: string,
    password: string
  ) => Promise<{ ok: boolean; user?: AppUser; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [demoUsers, setDemoUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async (): Promise<AppUser | null> => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const { data } = await parseJsonSafe<{
        user?: AppUser | null;
        demoUsers?: AppUser[];
      }>(res);
      if (!res.ok || !data) {
        setUser(null);
        return null;
      }
      setUser(data.user ?? null);
      setDemoUsers(Array.isArray(data.demoUsers) ? data.demoUsers : []);
      return data.user ?? null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void refreshUser();
    });
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const loginWithUserId = useCallback(async (userId: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const { data, errorText } = await parseJsonSafe<{
        user?: AppUser;
        message?: string;
      }>(res);
      if (!res.ok || !data?.user) {
        return {
          ok: false,
          error: data?.message || errorText || "Gagal login.",
        };
      }
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch {
      return {
        ok: false,
        error: "Gagal menghubungi server. Pastikan server Next.js berjalan.",
      };
    }
  }, []);

  const loginWithCredentials = useCallback(
    async (identifier: string, password: string) => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier, password }),
        });
        const { data, errorText } = await parseJsonSafe<{
          user?: AppUser;
          message?: string;
        }>(res);
        if (!res.ok || !data?.user) {
          return {
            ok: false,
            error: data?.message || errorText || "Gagal login.",
          };
        }
        setUser(data.user);
        return { ok: true, user: data.user };
      } catch {
        return {
          ok: false,
          error: "Gagal menghubungi server. Pastikan server Next.js berjalan.",
        };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        demoUsers,
        loading,
        refreshUser,
        loginWithUserId,
        loginWithCredentials,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
