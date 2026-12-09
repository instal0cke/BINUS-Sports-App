"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  ClipboardList,
  Lock,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BookingsTab } from "@/components/admin/BookingsTab";
import { FacilitiesTab } from "@/components/admin/FacilitiesTab";
import { ReportsTab } from "@/components/admin/ReportsTab";

type AdminTab = "facilities" | "bookings" | "reports";

export default function AdminDashboardPage() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("facilities");

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-slate-500">
        Memeriksa hak akses Administrator...
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-extrabold text-[#003B73]">
            Akses Khusus Administrator (BR #8)
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            {user
              ? `Akun Anda (${user.fullName} — ${user.role}) tidak memiliki izin Administrator. Silakan beralih ke akun Administrator (Budi Santoso) di halaman login.`
              : "Anda belum login. Silakan masuk sebagai Administrator (Budi Santoso) terlebih dahulu."}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="px-4 py-2.5 rounded-xl bg-[#003B73] hover:bg-[#002850] text-white text-xs font-bold transition-colors"
            >
              Ke Halaman Login / Ganti Akun
            </Link>
            {user && (
              <Link
                href="/"
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
              >
                Kembali ke Jadwal
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "facilities", label: "Facilities & Schedule", icon: Settings2 },
    { id: "bookings", label: "Booking Records", icon: ClipboardList },
    { id: "reports", label: "Daily & Monthly Reports", icon: BarChart3 },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#003B73] text-[#F39C12] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#003B73] tracking-tight">
              Administrator Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Pengelola: <strong>{user.fullName}</strong> ({user.nimOrNik}) •
              Manajemen Fasilitas, Jadwal, Reservasi & Laporan (BR #8 & BR #9)
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap gap-2 bg-white border border-slate-200 p-1.5 rounded-2xl">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                id={`admin-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#003B73] text-white"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    active ? "text-[#F39C12]" : "text-slate-400"
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "facilities" && <FacilitiesTab />}
      {activeTab === "bookings" && <BookingsTab />}
      {activeTab === "reports" && <ReportsTab />}
    </div>
  );
}
