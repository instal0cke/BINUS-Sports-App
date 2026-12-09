"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CreditCard,
  GraduationCap,
  KeyRound,
  Lock,
  QrCode,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useNotifications } from "@/components/NotificationProvider";
import { RoleBadge } from "@/components/StatusBadge";

const FALLBACK_DEMO_ACCOUNTS = [
  {
    id: "user-student",
    fullName: "Andi Pratama",
    email: "andi.pratama@binus.ac.id",
    binusianCardId: "BC-884120",
    nimOrNik: "2702210451",
    facultyOrUnit: "School of Computer Science",
    role: "STUDENT",
    isActive: true,
  },
  {
    id: "user-lecturer",
    fullName: "Dr. Siti Rahma",
    email: "siti.rahma@binus.ac.id",
    binusianCardId: "BC-102933",
    nimOrNik: "D4512",
    facultyOrUnit: "Computer Science Faculty",
    role: "LECTURER",
    isActive: true,
  },
  {
    id: "user-staff",
    fullName: "Hendra Wijaya",
    email: "hendra.wijaya@binus.ac.id",
    binusianCardId: "BC-304411",
    nimOrNik: "S8821",
    facultyOrUnit: "Student Services Center",
    role: "STAFF",
    isActive: true,
  },
  {
    id: "user-admin",
    fullName: "Budi Santoso",
    email: "budi.santoso@binus.ac.id",
    binusianCardId: "BC-000001",
    nimOrNik: "ADM-001",
    facultyOrUnit: "Sports & Multipurpose Hall Management",
    role: "ADMIN",
    isActive: true,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { user, demoUsers, loginWithUserId, loginWithCredentials } = useAuth();
  const { notify } = useNotifications();

  const [identifier, setIdentifier] = useState("andi.pratama@binus.ac.id");
  const [password, setPassword] = useState("binus123");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const accounts = demoUsers.length > 0 ? demoUsers : FALLBACK_DEMO_ACCOUNTS;

  const handleDemoLogin = async (userId: string) => {
    setErrorMsg(null);
    setSubmittingId(userId);
    try {
      const res = await loginWithUserId(userId);
      if (!res.ok || !res.user) {
        setErrorMsg(res.error || "Login gagal.");
        return;
      }
      notify({
        title: "Login BINUS SSO Berhasil",
        message: `Masuk sebagai ${res.user.fullName} (${res.user.role}).`,
        type: "success",
        category: "Auth",
      });
      router.push(res.user.role === "ADMIN" ? "/admin" : "/");
    } finally {
      setSubmittingId(null);
    }
  };

  const handleSsoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittingId("sso-form");
    try {
      const res = await loginWithCredentials(identifier, password);
      if (!res.ok || !res.user) {
        setErrorMsg(res.error || "Kredensial BINUS SSO tidak valid.");
        return;
      }
      notify({
        title: "Login BINUS SSO Berhasil",
        message: `Masuk sebagai ${res.user.fullName} (${res.user.role}).`,
        type: "success",
        category: "Auth",
      });
      router.push(res.user.role === "ADMIN" ? "/admin" : "/");
    } finally {
      setSubmittingId(null);
    }
  };

  const roleIcon = (role: string) => {
    if (role === "STUDENT") return <GraduationCap className="w-5 h-5 text-[#003B73]" />;
    if (role === "LECTURER") return <UserCheck className="w-5 h-5 text-amber-700" />;
    if (role === "STAFF") return <Users className="w-5 h-5 text-teal-700" />;
    return <ShieldCheck className="w-5 h-5 text-[#003B73]" />;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Campus Context & Mock BINUS SSO Form */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="bg-[#003B73] px-6 py-5 text-white border-b-2 border-[#F39C12]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F39C12] text-[#002850] flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-lg font-bold tracking-tight">
                    BINUS SSO Authentication
                  </h1>
                  <p className="text-xs text-blue-100">
                    Sports & Multipurpose Hall — BINUS @Malang
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSsoSubmit} className="p-6 space-y-4">
              {user && (
                <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900 flex items-center justify-between gap-2">
                  <div>
                    Sedang masuk sebagai{" "}
                    <span className="font-bold">{user.fullName}</span> (
                    {user.role}).
                  </div>
                  <Link
                    href="/"
                    className="font-bold text-[#003B73] hover:underline shrink-0"
                  >
                    Ke Jadwal →
                  </Link>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 font-medium"
                >
                  {errorMsg}
                </div>
              )}

              <div>
                <label
                  htmlFor="sso-identifier"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email BINUS / NIM / NIK / Binusian Card ID
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="sso-identifier"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="andi.pratama@binus.ac.id atau 2702210451"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#003B73] focus:border-transparent bg-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sso-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Password SSO (Simulasi Prototype)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="sso-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password demo"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#003B73] focus:border-transparent bg-white"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                id="sso-submit-btn"
                disabled={submittingId !== null}
                className="w-full py-2.5 px-4 rounded-xl bg-[#003B73] hover:bg-[#002850] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span>
                  {submittingId === "sso-form"
                    ? "Memverifikasi Akun..."
                    : "Masuk dengan BINUS SSO"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                <strong>Business Rule #4:</strong> Hanya Civitas Akademika BINUS
                terdaftar & aktif (Mahasiswa, Dosen, Staf, Admin) yang dapat
                mengakses dan memesan fasilitas olahraga.
              </p>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Mode Terminal Kiosk Lapangan
                </p>
                <p className="text-xs text-slate-500">
                  Simulasi tap Binusian Card & scan QR Code tanpa login akun.
                </p>
              </div>
            </div>
            <Link
              href="/kiosk"
              className="px-3.5 py-2 rounded-xl bg-[#F39C12] hover:bg-amber-500 text-[#002850] text-xs font-bold shrink-0 transition-colors"
            >
              Buka Kiosk
            </Link>
          </div>
        </div>

        {/* Right: 1-Click Demo Account Switcher */}
        <div className="lg:col-span-7">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-[#003B73]">
                  1-Click Demo Account Switcher
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih persona untuk mendemonstrasikan hak akses & aturan bisnis
                  (BR #1–#9).
                </p>
              </div>
              <span className="text-[11px] font-mono bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md self-start sm:self-auto">
                Release 1 Prototype
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
              {accounts.map((acc) => {
                const isCurrent = user?.id === acc.id;
                const isBusy = submittingId === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    id={`demo-login-${acc.role.toLowerCase()}`}
                    onClick={() => handleDemoLogin(acc.id)}
                    disabled={submittingId !== null}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer group ${
                      isCurrent
                        ? "border-[#003B73] bg-sky-50/60 ring-1 ring-[#003B73]"
                        : "border-slate-200 bg-white hover:border-[#003B73]/50 hover:shadow-sm"
                    } disabled:opacity-60`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 group-hover:bg-blue-50 transition-colors">
                        {roleIcon(acc.role)}
                      </div>
                      <RoleBadge role={acc.role} />
                    </div>

                    <div className="mt-3">
                      <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                        <span>{acc.fullName}</span>
                        {isCurrent && (
                          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                            Aktif
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{acc.facultyOrUnit}</span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-600">
                      <div>
                        <span className="text-slate-400 block font-sans">
                          NIM / NIK
                        </span>
                        <span className="font-semibold text-slate-800">
                          {acc.nimOrNik}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-sans">
                          Binusian Card
                        </span>
                        <span className="font-semibold text-[#003B73] inline-flex items-center gap-1">
                          <CreditCard className="w-3 h-3" />
                          {acc.binusianCardId}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs font-semibold text-[#003B73]">
                      <span>
                        {isBusy ? "Mengalihkan sesi..." : "Masuk sebagai peran ini"}
                      </span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
