# BINUS Sports Facility Booking System (Release 1 Prototype)

Prototype sistem reservasi fasilitas olahraga untuk **BINUS @Malang (Sports & Multipurpose Hall)** sebagai demonstrasi proyek akademik (*Program Design Methods*), mencakup seluruh **9 Core Business Rules (BR #1–#9)** dan alur pengguna **Release 1**.

## Tech Stack

- **Framework:** Next.js (App Router) + TypeScript
- **Styling & UI:** Tailwind CSS + `lucide-react`
- **Database & ORM:** SQLite + Prisma ORM (mendukung transaksi ACID untuk mencegah double-booking)
- **Grafik & Export:** Recharts (chart utilisasi Admin), `qrcode` (Digital QR Pass), Export CSV & Print-to-PDF

---

## Prasyarat

- **Node.js** versi 20+ (`v22.x` direkomendasikan)
- **npm** versi 10+

---

## Cara Menjalankan Aplikasi

### 1. Clone Repository

```bash
git clone https://github.com/instal0cke/BINUS-Sports-App.git
cd BINUS-Sports-App
```

### 2. Install Dependensi

```bash
npm install
```

*(Skrip `postinstall` akan otomatis menjalankan `prisma generate`.)*

### 3. Setup Environment & Seed Database (Satu Perintah)

Jalankan perintah berikut untuk otomatis membuat `.env` (jika belum ada), generate Prisma Client, membuat tabel SQLite (`prisma/dev.db`), dan mengisi seed data awal:

```bash
npm run setup
```

> Jika ingin setup manual per langkah:
> - **macOS / Linux / Git Bash:** `cp .env.example .env`
> - **Windows CMD:** `copy .env.example .env`
> - **Windows PowerShell:** `Copy-Item .env.example .env`
> Lalu jalankan:
> ```bash
> npx prisma generate
> npx prisma db push
> npx prisma db seed
> ```

Untuk mereset dan mengisi ulang database dari awal kapan saja:

```bash
npm run db:reset
```

### 4. Jalankan Aplikasi

**Mode Development:**

```bash
npm run dev
```

**Mode Production:**

```bash
npm run build
npm run start
```

Setelah server aktif, buka **`http://localhost:3000`** di browser Anda (otomatis diarahkan ke `/login` jika belum login).

---

## Troubleshooting

Jika muncul error saat login atau mengakses Kiosk Simulator (seperti `Gagal login` atau respons kosong):
1. Pastikan Anda sudah menjalankan `npm run setup` di folder root proyek sehingga file `.env` dan `prisma/dev.db` sudah terbuat.
2. Pastikan sudah menjalankan `npx prisma generate` (khususnya jika baru berpindah OS antara Windows/macOS/Linux).
3. Restart server `npm run dev` setelah menjalankan `npm run setup`.

---

## Akun Demo (1-Click Switcher & Mock BINUS SSO)

Pada halaman `/login`, tersedia tombol **1-Click Demo Account Switcher** maupun form login BINUS SSO (gunakan email/NIM/NIK dan kata sandi apa saja untuk simulasi):

| Peran | Nama | Email | NIM / NIK | Binusian Card ID |
| --- | --- | --- | --- | --- |
| `STUDENT` | Andi Pratama | `andi.pratama@binus.ac.id` | `2702210451` | `BC-884120` |
| `LECTURER` | Dr. Siti Rahma | `siti.rahma@binus.ac.id` | `D4512` | `BC-102933` |
| `STAFF` | Hendra Wijaya | `hendra.wijaya@binus.ac.id` | `S8821` | `BC-304411` |
| `ADMIN` | Budi Santoso | `budi.santoso@binus.ac.id` | `ADM-001` | `BC-000001` |

---

## Halaman Aplikasi (Release 1)

- **`/login`** — Mock BINUS SSO & 1-Click Demo Account Switcher.
- **`/`** — Jadwal real-time 4 lapangan (`Basketball`, `Futsal`, `Volleyball`, `Badminton`) × 13 slot (`06:00–19:00`), rentang booking H-3, modal konfirmasi, serta E-Ticket QR Code.
- **`/my-bookings`** — Riwayat reservasi pengguna, penampil QR Pass, dan pembatalan mandiri sebelum jam mulai (BR #6 & BR #7).
- **`/kiosk`** — Simulator terminal check-in (`KIOSK-GOR-01`) untuk tap **Binusian Card** atau scan **QR Code** (`"Check-In Berhasil — Selamat Bermain!"`), dilengkapi tombol **Simulate No-Show Check (+15 Min)**.
- **`/admin`** — Dashboard khusus peran `ADMIN`:
  - **Facilities & Schedule:** Toggle status `ACTIVE`/`MAINTENANCE`, atur `maxAdvanceDays` & `noShowToleranceMin`.
  - **Booking Records:** Pencarian & filter reservasi, *Force Cancel*, dan simulasi *No-Show Auto-Cancel*.
  - **Daily & Monthly Reports:** KPI ringkasan, grafik Recharts (per lapangan & jam sibuk), Export CSV, dan Print-to-PDF.

---

## Core Business Rules yang Ditegakkan

1. **BR #1 (Operating Hours):** Jam operasional harian `06:00–19:00`.
2. **BR #2 (1-Hour Slots):** Slot reservasi berdurasi tepat 1 jam (`06:00–07:00` s/d `18:00–19:00`, 13 slot/hari per lapangan).
3. **BR #3 (No Court Conflict):** Satu lapangan tidak dapat dipesan lebih dari satu pengguna pada tanggal & jam yang sama untuk status `CONFIRMED` / `CHECKED_IN`.
4. **BR #4 (Registered Users Only):** Hanya pengguna terdaftar & aktif (`STUDENT`, `LECTURER`, `STAFF`, `ADMIN`) yang dapat mengakses dan memesan fasilitas.
5. **BR #5 (No User Double-Booking):** Satu pengguna hanya boleh memesan satu lapangan pada tanggal & slot jam yang sama.
6. **BR #6 (Self-Cancellation):** Pembatalan mandiri hanya diizinkan sebelum `startTime`.
7. **BR #7 (Auto-Update Availability):** Ketersediaan slot otomatis diperbarui setelah pemesanan, pembatalan, atau auto-cancel no-show.
8. **BR #8 (Admin Management):** Admin dapat mengelola status fasilitas (`ACTIVE`/`MAINTENANCE`), kebijakan jadwal (`maxAdvanceDays`, `noShowToleranceMin`), dan catatan reservasi (*force cancel*).
9. **BR #9 (Reporting):** Laporan harian & bulanan mencakup total booking, check-in, pembatalan, auto-cancel, tingkat utilisasi (%), distribusi jam sibuk, serta export CSV/PDF.
