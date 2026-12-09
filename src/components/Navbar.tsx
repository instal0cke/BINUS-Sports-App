"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CalendarDays,
  ClipboardList,
  LogIn,
  LogOut,
  Menu,
  QrCode,
  ShieldCheck,
  Trophy,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useNotifications } from "./NotificationProvider";
import { RoleBadge } from "./StatusBadge";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { unreadCount, setDrawerOpen, markAllRead, notify } = useNotifications();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    {
      href: "/",
      label: "Jadwal & Booking",
      icon: CalendarDays,
      show: Boolean(user),
    },
    {
      href: "/my-bookings",
      label: "Reservasi Saya",
      icon: ClipboardList,
      show: Boolean(user),
    },
    {
      href: "/kiosk",
      label: "Kiosk Simulator",
      icon: QrCode,
      show: true,
    },
    {
      href: "/admin",
      label: "Admin Panel",
      icon: ShieldCheck,
      show: user?.role === "ADMIN",
    },
  ].filter((item) => item.show);

  const handleOpenDrawer = () => {
    setDrawerOpen(true);
    markAllRead();
  };

  const handleLogout = async () => {
    await logout();
    notify({
      title: "Logout Berhasil",
      message: "Sesi BINUS SSO Anda telah diakhiri.",
      type: "info",
      category: "Auth",
    });
    setMobileMenuOpen(false);
    router.push("/login");
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-[#003B73] text-white border-b-[3px] border-[#F39C12] shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link
            href={user ? "/" : "/login"}
            className="flex items-center gap-3 shrink-0 group"
          >
            <div className="w-9 h-9 rounded-lg bg-[#F39C12] text-[#002850] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
              <Trophy className="w-5 h-5 stroke-[2.25]" />
            </div>
            <div className="leading-tight">
              <div className="text-sm sm:text-base font-bold tracking-tight">
                BINUS Sports Booking
              </div>
              <div className="text-[11px] text-blue-100/90 font-medium hidden sm:block">
                BINUS @Malang • Sports & Multipurpose Hall
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-white/15 text-white shadow-xs"
                      : "text-blue-100 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#F39C12]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Notification Drawer Trigger */}
            <button
              type="button"
              onClick={handleOpenDrawer}
              id="nav-notifications-btn"
              className="relative p-2 rounded-lg text-blue-100 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              title="Log Notifikasi Simulasi"
              aria-label="Buka log notifikasi"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F39C12] text-[#002850] text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {user ? (
              <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-white/20">
                <div className="text-right leading-tight">
                  <div className="text-xs font-semibold text-white">
                    {user.fullName}
                  </div>
                  <div className="text-[11px] text-blue-100 font-mono">
                    {user.nimOrNik} • {user.binusianCardId}
                  </div>
                </div>
                <RoleBadge role={user.role} />
                <Link
                  href="/login"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Ganti Akun Demo"
                >
                  Ganti Akun
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  id="nav-logout-btn"
                  className="p-1.5 rounded-lg text-blue-100 hover:bg-rose-500/20 hover:text-white transition-colors cursor-pointer"
                  title="Keluar"
                  aria-label="Keluar"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#F39C12] text-[#002850] hover:bg-amber-400 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Login SSO</span>
              </Link>
            )}

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-blue-100 hover:bg-white/10 cursor-pointer"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#002850] border-t border-white/10 px-4 py-3 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive
                    ? "bg-white/15 text-white"
                    : "text-blue-100 hover:bg-white/10"
                }`}
              >
                <Icon className="w-4 h-4 text-[#F39C12]" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {user && (
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
              <div className="text-xs">
                <div className="font-semibold text-white">{user.fullName}</div>
                <div className="text-blue-200 font-mono">
                  {user.role} • {user.binusianCardId}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-2.5 py-1.5 rounded bg-white/10 text-xs font-semibold"
                >
                  Ganti Akun
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-2.5 py-1.5 rounded bg-rose-500/80 text-xs font-semibold cursor-pointer"
                >
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
