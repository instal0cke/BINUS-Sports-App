export type UserRole = "STUDENT" | "LECTURER" | "STAFF" | "ADMIN";

export type FacilityStatus = "ACTIVE" | "MAINTENANCE";

export type ReservationStatus =
  | "CONFIRMED"
  | "CHECKED_IN"
  | "CANCELLED"
  | "AUTO_CANCELLED"
  | "COMPLETED";

export type SlotState =
  | "AVAILABLE"
  | "BOOKED"
  | "OWN_BOOKING"
  | "MAINTENANCE"
  | "PAST";

export interface AppUser {
  id: string;
  fullName: string;
  email: string;
  binusianCardId: string;
  nimOrNik: string;
  facultyOrUnit: string;
  role: UserRole | string;
  isActive: boolean;
}

export interface OperatingScheduleDTO {
  id: string;
  facilityId: string;
  openTime: string;
  closeTime: string;
  slotDurationMin: number;
  maxAdvanceDays: number;
  noShowToleranceMin: number;
}

export interface AvailabilitySlotDTO {
  startTime: string;
  endTime: string;
  slotState: SlotState;
  reservationId: string | null;
  reservationStatus: string | null;
  bookedBy: string | null;
  userHasOtherBookingAtTime: boolean;
}

export interface FacilityAvailabilityDTO {
  id: string;
  name: string;
  sportType: string;
  locationArea: string;
  status: FacilityStatus | string;
  schedule: OperatingScheduleDTO | null;
  isWithinWindow: boolean;
  slots: AvailabilitySlotDTO[];
}

export interface AvailabilityResponseDTO {
  serverDate: string;
  serverTime: string;
  selectedDate: string;
  minDate: string;
  maxDate: string;
  maxAdvanceDays: number;
  isDateWithinWindow: boolean;
  facilities: FacilityAvailabilityDTO[];
}

export interface CheckInRecordDTO {
  id: string;
  reservationId: string;
  checkInTime: string;
  method: "BINUSIAN_CARD" | "QR_CODE" | string;
  kioskTerminalId: string;
}

export interface ReservationDTO {
  id: string;
  userId: string;
  facilityId: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: ReservationStatus | string;
  qrToken: string;
  createdAt: string;
  canCancel?: boolean;
  facility: {
    id: string;
    name: string;
    sportType: string;
    locationArea: string;
    status: string;
  };
  user?: {
    id: string;
    fullName: string;
    email?: string;
    binusianCardId: string;
    nimOrNik: string;
    facultyOrUnit?: string;
    role: string;
  };
  checkInRecord?: CheckInRecordDTO | null;
}
