import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { NotificationProvider } from "@/components/NotificationProvider";
import { Navbar } from "@/components/Navbar";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "BINUS Sports Facility Booking System — BINUS @Malang",
  description:
    "Prototype Sistem Reservasi Fasilitas Olahraga BINUS University @Malang (Release 1)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-slate-900">
        <AuthProvider>
          <NotificationProvider>
            <Navbar />
            <main className="flex-1 w-full">{children}</main>
            <footer className="no-print border-t border-slate-200 bg-white py-4 mt-10">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  BINUS @Malang Sports & Multipurpose Hall — Release 1 Prototype
                </span>
                <span>
                  Operasional Harian: 06:00–19:00 • Slot 1 Jam • Toleransi No-Show 15 Menit
                </span>
              </div>
            </footer>
          </NotificationProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
