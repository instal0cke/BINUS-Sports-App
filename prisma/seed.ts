import { PrismaClient } from "@prisma/client";
import { addDays, getAppNow, minutesToTimeStr } from "../src/lib/time";

const prisma = new PrismaClient();

async function main() {
  const now = getAppNow();
  const today = now.dateStr;
  const monthStart = `${now.monthStr}-01`;

  const pastDateInMonth = (daysAgo: number): string => {
    const candidate = addDays(today, -daysAgo);
    return candidate >= monthStart ? candidate : today;
  };

  console.log(`Seeding BINUS Sports Facility Booking DB for date ${today} (${now.timeStr} UTC)...`);

  // Clean existing records in FK-safe order
  await prisma.checkInRecord.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.operatingSchedule.deleteMany();
  await prisma.sportsFacility.deleteMany();
  await prisma.user.deleteMany();

  // 1. Seed 4 Demo Users (exact spec Section 5.1)
  const users = [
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

  for (const u of users) {
    await prisma.user.create({ data: u });
  }

  // 2. Seed 4 Sports Facilities + Operating Schedules (06:00-19:00, 60 min, H-3, 15 min no-show)
  const facilities = [
    {
      id: "fac-basketball",
      name: "Basketball Court",
      sportType: "BASKETBALL",
      locationArea: "Sports Hall Lt. 1 — Main Arena",
      status: "ACTIVE",
      scheduleId: "sched-basketball",
    },
    {
      id: "fac-futsal",
      name: "Futsal Court",
      sportType: "FUTSAL",
      locationArea: "Sports Hall Lt. 1 — Indoor Turf",
      status: "ACTIVE",
      scheduleId: "sched-futsal",
    },
    {
      id: "fac-volleyball",
      name: "Volleyball Court",
      sportType: "VOLLEYBALL",
      locationArea: "Multipurpose Hall Lt. 2 — East Wing",
      status: "ACTIVE",
      scheduleId: "sched-volleyball",
    },
    {
      id: "fac-badminton",
      name: "Badminton Court",
      sportType: "BADMINTON",
      locationArea: "Multipurpose Hall Lt. 2 — Court A",
      status: "ACTIVE",
      scheduleId: "sched-badminton",
    },
  ];

  for (const f of facilities) {
    await prisma.sportsFacility.create({
      data: {
        id: f.id,
        name: f.name,
        sportType: f.sportType,
        locationArea: f.locationArea,
        status: f.status,
        schedule: {
          create: {
            id: f.scheduleId,
            openTime: "06:00",
            closeTime: "19:00",
            slotDurationMin: 60,
            maxAdvanceDays: 3,
            noShowToleranceMin: 15,
          },
        },
      },
    });
  }

  // 3. Seed 14 Realistic Reservations across current month & today + upcoming H-3 window
  const dPast1 = pastDateInMonth(1);
  const dPast2 = pastDateInMonth(2);
  const dPast3 = pastDateInMonth(3);
  const dPast4 = pastDateInMonth(4);
  const dPast5 = pastDateInMonth(5);
  const dTomorrow = addDays(today, 1);
  const dDayAfter = addDays(today, 2);

  // Pick safe slot hours relative to current UTC hour for today's records
  // At 15:xx UTC: pastSlotA = 09:00, pastSlotB = 10:00, checkedInSlot = 14:00, upcomingA = 16:00, upcomingB = 17:00
  const overdueHourA = now.hours >= 9 ? now.hours - 2 : 6;
  const overdueHourB = now.hours >= 8 ? now.hours - 1 : 6;
  const checkedInHour = now.hours >= 7 && now.hours <= 18 ? now.hours : 10;
  const upcomingHourA = now.hours < 17 ? Math.max(now.hours + 1, 6) : -1;
  const upcomingHourB = now.hours < 16 ? Math.max(now.hours + 2, 7) : -1;

  const slotFromHour = (h: number) => ({
    startTime: minutesToTimeStr(h * 60),
    endTime: minutesToTimeStr((h + 1) * 60),
  });

  type SeedRes = {
    id: string;
    userId: string;
    facilityId: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    status: string;
    qrToken: string;
    checkIn?: { id: string; method: "BINUSIAN_CARD" | "QR_CODE"; hoursAgo?: number };
  };

  const daySeq: Record<string, number> = {};
  const nextId = (dateStr: string) => {
    const compact = dateStr.replace(/-/g, "");
    daySeq[compact] = (daySeq[compact] || 0) + 1;
    return `RES-${compact}-${String(daySeq[compact]).padStart(3, "0")}`;
  };

  const reservations: SeedRes[] = [
    // --- Historical records in current month for Reports & History ---
    {
      id: nextId(dPast5),
      userId: "user-student",
      facilityId: "fac-basketball",
      bookingDate: dPast5,
      startTime: "08:00",
      endTime: "09:00",
      status: "COMPLETED",
      qrToken: "QR-BINUS-SEED-001",
      checkIn: { id: "CHK-SEED-001", method: "BINUSIAN_CARD", hoursAgo: 120 },
    },
    {
      id: nextId(dPast4),
      userId: "user-lecturer",
      facilityId: "fac-badminton",
      bookingDate: dPast4,
      startTime: "09:00",
      endTime: "10:00",
      status: "COMPLETED",
      qrToken: "QR-BINUS-SEED-002",
      checkIn: { id: "CHK-SEED-002", method: "QR_CODE", hoursAgo: 96 },
    },
    {
      id: nextId(dPast3),
      userId: "user-staff",
      facilityId: "fac-futsal",
      bookingDate: dPast3,
      startTime: "16:00",
      endTime: "17:00",
      status: "COMPLETED",
      qrToken: "QR-BINUS-SEED-003",
      checkIn: { id: "CHK-SEED-003", method: "BINUSIAN_CARD", hoursAgo: 72 },
    },
    {
      id: nextId(dPast2),
      userId: "user-student",
      facilityId: "fac-volleyball",
      bookingDate: dPast2,
      startTime: "15:00",
      endTime: "16:00",
      status: "COMPLETED",
      qrToken: "QR-BINUS-SEED-004",
      checkIn: { id: "CHK-SEED-004", method: "QR_CODE", hoursAgo: 48 },
    },
    {
      id: nextId(dPast3),
      userId: "user-student",
      facilityId: "fac-badminton",
      bookingDate: dPast3,
      startTime: "11:00",
      endTime: "12:00",
      status: "CANCELLED",
      qrToken: "QR-BINUS-SEED-005",
    },
    {
      id: nextId(dPast2),
      userId: "user-lecturer",
      facilityId: "fac-basketball",
      bookingDate: dPast2,
      startTime: "13:00",
      endTime: "14:00",
      status: "CANCELLED",
      qrToken: "QR-BINUS-SEED-006",
    },
    {
      id: nextId(dPast1),
      userId: "user-staff",
      facilityId: "fac-volleyball",
      bookingDate: dPast1,
      startTime: "10:00",
      endTime: "11:00",
      status: "AUTO_CANCELLED",
      qrToken: "QR-BINUS-SEED-007",
    },
    {
      id: nextId(dPast1),
      userId: "user-student",
      facilityId: "fac-futsal",
      bookingDate: dPast1,
      startTime: "17:00",
      endTime: "18:00",
      status: "AUTO_CANCELLED",
      qrToken: "QR-BINUS-SEED-008",
    },

    // --- Today: 1 active CHECKED_IN booking ---
    {
      id: nextId(today),
      userId: "user-lecturer",
      facilityId: "fac-badminton",
      bookingDate: today,
      ...slotFromHour(checkedInHour),
      status: "CHECKED_IN",
      qrToken: "QR-BINUS-SEED-009",
      checkIn: { id: "CHK-SEED-009", method: "BINUSIAN_CARD", hoursAgo: 0 },
    },

    // --- Overdue CONFIRMED bookings (No-Show Auto-Cancel demo candidates) ---
    {
      id: nextId(now.hours >= 7 ? today : dPast1),
      userId: "user-staff",
      facilityId: "fac-volleyball",
      bookingDate: now.hours >= 7 ? today : dPast1,
      ...slotFromHour(now.hours >= 7 ? overdueHourA : 14),
      status: "CONFIRMED",
      qrToken: "QR-BINUS-SEED-010",
    },
    {
      id: nextId(now.hours >= 8 ? today : dPast1),
      userId: "user-student",
      facilityId: "fac-futsal",
      bookingDate: now.hours >= 8 ? today : dPast1,
      ...slotFromHour(now.hours >= 8 ? overdueHourB : 15),
      status: "CONFIRMED",
      qrToken: "QR-BINUS-SEED-011",
    },

    // --- Upcoming CONFIRMED bookings (Today if still open, else Tomorrow) ---
    {
      id: nextId(upcomingHourA >= 0 ? today : dTomorrow),
      userId: "user-student",
      facilityId: "fac-basketball",
      bookingDate: upcomingHourA >= 0 ? today : dTomorrow,
      ...slotFromHour(upcomingHourA >= 0 ? upcomingHourA : 9),
      status: "CONFIRMED",
      qrToken: "QR-BINUS-SEED-012",
    },
    {
      id: nextId(upcomingHourB >= 0 ? today : dTomorrow),
      userId: "user-staff",
      facilityId: "fac-futsal",
      bookingDate: upcomingHourB >= 0 ? today : dTomorrow,
      ...slotFromHour(upcomingHourB >= 0 ? upcomingHourB : 11),
      status: "CONFIRMED",
      qrToken: "QR-BINUS-SEED-013",
    },

    // --- Future H+1 and H+2 bookings for Cancellation / BR #5 / Kiosk testing ---
    {
      id: nextId(dTomorrow),
      userId: "user-student",
      facilityId: "fac-futsal",
      bookingDate: dTomorrow,
      startTime: "16:00",
      endTime: "17:00",
      status: "CONFIRMED",
      qrToken: "QR-BINUS-SEED-014",
    },
    {
      id: nextId(dDayAfter),
      userId: "user-lecturer",
      facilityId: "fac-basketball",
      bookingDate: dDayAfter,
      startTime: "10:00",
      endTime: "11:00",
      status: "CONFIRMED",
      qrToken: "QR-BINUS-SEED-015",
    },
  ];

  // Validate seed integrity against BR #3 & BR #5 before inserting
  const courtSlotKeys = new Set<string>();
  const userSlotKeys = new Set<string>();
  for (const r of reservations) {
    if (r.status === "CONFIRMED" || r.status === "CHECKED_IN") {
      const courtKey = `${r.facilityId}|${r.bookingDate}|${r.startTime}`;
      const userKey = `${r.userId}|${r.bookingDate}|${r.startTime}`;
      if (courtSlotKeys.has(courtKey)) {
        throw new Error(`Seed conflict BR #3: ${courtKey}`);
      }
      if (userSlotKeys.has(userKey)) {
        throw new Error(`Seed conflict BR #5: ${userKey}`);
      }
      courtSlotKeys.add(courtKey);
      userSlotKeys.add(userKey);
    }
  }

  for (const r of reservations) {
    await prisma.reservation.create({
      data: {
        id: r.id,
        userId: r.userId,
        facilityId: r.facilityId,
        bookingDate: r.bookingDate,
        startTime: r.startTime,
        endTime: r.endTime,
        status: r.status,
        qrToken: r.qrToken,
      },
    });

    if (r.checkIn) {
      const checkInDate = new Date(
        Date.now() - (r.checkIn.hoursAgo || 0) * 60 * 60 * 1000
      );
      await prisma.checkInRecord.create({
        data: {
          id: r.checkIn.id,
          reservationId: r.id,
          checkInTime: checkInDate,
          method: r.checkIn.method,
          kioskTerminalId: "KIOSK-GOR-01",
        },
      });
    }
  }

  console.log(
    `Seeded ${users.length} users, ${facilities.length} facilities, and ${reservations.length} reservations.`
  );
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
