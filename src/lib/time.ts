export interface AppNow {
  dateStr: string; // YYYY-MM-DD
  monthStr: string; // YYYY-MM
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  totalMinutes: number;
  timeStr: string; // HH:MM
}

export interface TimeSlotDef {
  startTime: string;
  endTime: string;
}

export function getAppTimezone(): string {
  return process.env.APP_TIMEZONE || "UTC";
}

export function getAppNow(overrideIso?: string): AppNow {
  const date = overrideIso ? new Date(overrideIso) : new Date();
  const timeZone = getAppTimezone();

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  // Intl hour12:false can occasionally return "24" at midnight in some locales
  const rawHour = Number(map.hour);
  const hours = rawHour === 24 ? 0 : rawHour;
  const minutes = Number(map.minute);

  const pad = (n: number) => String(n).padStart(2, "0");
  const dateStr = `${year}-${pad(month)}-${pad(day)}`;
  const monthStr = `${year}-${pad(month)}`;
  const timeStr = `${pad(hours)}:${pad(minutes)}`;

  return {
    dateStr,
    monthStr,
    year,
    month,
    day,
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
    timeStr,
  };
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

export function isValidMonthString(monthStr: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(monthStr)) return false;
  const [, m] = monthStr.split("-").map(Number);
  return m >= 1 && m <= 12;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function parseTimeToMinutes(hhmm: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!match) return -1;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return -1;
  return h * 60 + m;
}

export function minutesToTimeStr(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function generateDailySlots(
  openTime = "06:00",
  closeTime = "19:00",
  slotDurationMin = 60
): TimeSlotDef[] {
  const openMin = parseTimeToMinutes(openTime);
  const closeMin = parseTimeToMinutes(closeTime);
  if (openMin < 0 || closeMin <= openMin || slotDurationMin <= 0) {
    return [];
  }

  const slots: TimeSlotDef[] = [];
  for (let t = openMin; t + slotDurationMin <= closeMin; t += slotDurationMin) {
    slots.push({
      startTime: minutesToTimeStr(t),
      endTime: minutesToTimeStr(t + slotDurationMin),
    });
  }
  return slots;
}

export function isSlotInPast(
  bookingDate: string,
  startTime: string,
  now: AppNow = getAppNow()
): boolean {
  if (bookingDate < now.dateStr) return true;
  if (bookingDate > now.dateStr) return false;
  const slotStartMin = parseTimeToMinutes(startTime);
  if (slotStartMin < 0) return true;
  return now.totalMinutes >= slotStartMin;
}

export function isReservationOverdueNoShow(
  bookingDate: string,
  startTime: string,
  toleranceMin: number,
  now: AppNow = getAppNow()
): boolean {
  if (bookingDate < now.dateStr) return true;
  if (bookingDate > now.dateStr) return false;
  const slotStartMin = parseTimeToMinutes(startTime);
  if (slotStartMin < 0) return false;
  return now.totalMinutes >= slotStartMin + toleranceMin;
}

export function getDaysInMonth(monthStr: string): number {
  const [y, m] = monthStr.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function formatReadableDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}
